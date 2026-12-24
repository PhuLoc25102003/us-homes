'use client';

import type { Lead } from '@homes/shared';
import { Copy, Ellipsis, MessageSquare, TextQuote } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ActionRow } from '@/components/common/action-row';
import { MessageComposer } from '@/components/common/message-composer';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLeadFollowUp, useReplyLead } from '../hooks';
import { SendHomes } from './send-homes';
import { SetTour } from './set-tour';

const TEMPLATES = ['available', 'askTime', 'checkIn', 'gone'] as const;
type Template = (typeof TEMPLATES)[number];

/** `sms:` trên iPhone cần `&body=`, máy khác cần `?body=`; `?&body=` chạy được ở cả hai. */
const smsUrl = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`;

interface Props {
  lead: Lead;
  /** Ký cuối câu soạn sẵn. */
  sender: string;
}

/** Trả lời khách ngay dưới cuộc trò chuyện: web gửi mail, hoặc agent tự nhắn từ điện thoại. */
export function ReplyDraft({ lead, sender }: Props) {
  const { t } = useTranslation();
  const reply = useReplyLead(lead);
  const { id, name, email, listing, replyCount } = lead;
  const textOf = (template: Template) => {
    const text = t(`reply.templates.${template}.text`, {
      address: `${listing.addressLine}, ${listing.city}`,
    });
    // Đang nói chuyện dở thì không chào lại từ đầu.
    return replyCount > 0 ? text : [t('reply.hello', { name }), text, sender].join('\n\n');
  };
  return (
    <MessageComposer
      threadId={id}
      label={t('reply.writeTo', { name })}
      send={
        email
          ? {
              ...reply,
              mutate: (message, { onSuccess }) =>
                reply.mutate(message, {
                  onSuccess: ({ emailed }) => {
                    if (!emailed) toast.info(t('reply.sentOnSite', { name }));
                    onSuccess();
                  },
                }),
            }
          : undefined
      }
    >
      {({ text, setText }) => (
        <ActionRow className="gap-1 max-sm:*:border-transparent max-sm:*:py-1.5 sm:gap-2 sm:*:px-2">
          <Templates onPick={(template) => setText(textOf(template))} />
          <SendHomes client={lead} />
          {listing.isRemoved ? null : <SetTour lead={lead} />}
          <OtherWays lead={lead} text={text} />
        </ActionRow>
      )}
    </MessageComposer>
  );
}

const MENU_ITEM = 'w-full justify-start rounded-md text-start';

function Templates({ onPick }: { onPick: (template: Template) => void }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary">
          <TextQuote aria-hidden className="size-5 rtl:-scale-x-100" />
          {t('reply.pick')}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t('reply.pick')} className="flex flex-col p-2">
        {TEMPLATES.map((template) => (
          <Button
            key={template}
            variant="ghost"
            className={MENU_ITEM}
            onClick={() => {
              onPick(template);
              setIsOpen(false);
            }}
          >
            {t(`reply.templates.${template}.label`)}
          </Button>
        ))}
      </PopoverContent>
    </Popover>
  );
}

/** Nhắn từ điện thoại của agent, hoặc chép chữ đi nơi khác. */
function OtherWays({ lead, text }: { lead: Lead; text: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { id, name, email, phone, contactConsent, status } = lead;
  const followUp = useLeadFollowUp(id);
  /** Mở ứng dụng gửi tin là đã trả lời khách. */
  const markContacted = () => {
    setIsOpen(false);
    if (status !== 'new') return;
    followUp.mutate(
      { next: { status: 'contacted' }, previous: { status } },
      { onError: () => toast.error(t('inbox.updateFailed')) },
    );
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('reply.copied'));
      setIsOpen(false);
    } catch {
      toast.error(t('reply.copyFailed'));
    }
  };
  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button variant="secondary" aria-label={t('reply.moreOf', { name })}>
          <Ellipsis aria-hidden className="size-5" />
          {t('reply.more')}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        aria-label={t('reply.moreOf', { name })}
        className="flex flex-col p-2"
      >
        {phone && contactConsent ? (
          <Button asChild variant="ghost" className={MENU_ITEM}>
            <a href={smsUrl(phone, text)} onClick={markContacted}>
              <MessageSquare aria-hidden className="size-5" />
              {t('reply.sms')}
            </a>
          </Button>
        ) : null}
        <Button
          variant="ghost"
          className={MENU_ITEM}
          disabled={!text.trim()}
          onClick={() => void copy()}
        >
          <Copy aria-hidden className="size-5" />
          {t('reply.copy')}
        </Button>
        <p className="border-t border-border px-4 pt-3 pb-2 text-small text-text-muted">
          {t(email ? 'reply.hint' : 'reply.hintNoEmail')}
          {phone && !contactConsent ? ` ${t('reply.noTexts')}` : null}
        </p>
      </PopoverContent>
    </Popover>
  );
}
