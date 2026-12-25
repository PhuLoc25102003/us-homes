'use client';

import type { Lead } from '@homes/shared';
import { Copy, Ellipsis, MessageSquare } from 'lucide-react';
import { useState, type ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ActionRow } from '@/components/common/action-row';
import { MessageComposer } from '@/components/common/message-composer';
import { StartingTexts } from '@/components/common/starting-texts';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { useLeadFollowUp, useReplyLead } from '../hooks';
import { SendHomes } from './send-homes';
import { SetTour } from './set-tour';

const TEMPLATES = ['available', 'askTime', 'checkIn', 'gone'] as const;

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
  const { id, name, email, phone, contactConsent, listing, replyCount } = lead;
  const canText = Boolean(phone && contactConsent);
  const address = `${listing.addressLine}, ${listing.city}`;
  /** Đang nói chuyện dở, hay đã viết sẵn lời chào, thì không chào lại từ đầu. */
  const builtIn = (hasStarted: boolean) =>
    TEMPLATES.map((template) => {
      const text = t(`reply.templates.${template}.text`, { address });
      return {
        label: t(`reply.templates.${template}.label`),
        text: hasStarted ? text : [t('reply.hello', { name }), text, sender].join('\n\n'),
      };
    });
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
      {(draft) => (
        <>
          <ActionRow className="gap-1 max-sm:*:border-transparent max-sm:*:py-1.5 sm:gap-2 sm:*:px-2">
            <StartingTexts
              draft={draft}
              subject={{ name, address }}
              builtIn={builtIn(replyCount > 0 || Boolean(draft.text.trim()))}
            />
            <SendHomes client={lead} />
            {listing.isRemoved ? null : <SetTour lead={lead} />}
            {canText ? <OtherWays lead={lead} text={draft.text} /> : null}
            {!canText && draft.text.trim() ? <CopyText text={draft.text} /> : null}
          </ActionRow>
          <p className={cn('text-tiny text-text-muted', email && 'max-sm:sr-only')}>
            {t(email ? 'reply.hint' : canText ? 'reply.hintNoEmail' : 'reply.noTexts')}
          </p>
        </>
      )}
    </MessageComposer>
  );
}

const MENU_ITEM = 'w-full justify-start rounded-md text-start';

interface CopyTextProps extends Pick<
  ComponentProps<typeof Button>,
  'variant' | 'className' | 'disabled'
> {
  text: string;
  onCopied?: () => void;
}

/** Chép chữ đang viết để dán sang ứng dụng khác. */
function CopyText({ text, onCopied, ...rest }: CopyTextProps) {
  const { t } = useTranslation();
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('reply.copied'));
      onCopied?.();
    } catch {
      toast.error(t('reply.copyFailed'));
    }
  };
  return (
    <Button variant="secondary" {...rest} onClick={() => void copy()}>
      <Copy aria-hidden className="size-5" />
      {t('reply.copy')}
    </Button>
  );
}

/** Khách cho phép nhắn tin: nhắn từ điện thoại của agent, hoặc chép chữ đi nơi khác. */
function OtherWays({ lead, text }: { lead: Lead; text: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { id, name, phone, status } = lead;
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
        <Button asChild variant="ghost" className={MENU_ITEM}>
          <a href={smsUrl(phone ?? '', text)} onClick={markContacted}>
            <MessageSquare aria-hidden className="size-5" />
            {t('reply.sms')}
          </a>
        </Button>
        <CopyText
          text={text}
          variant="ghost"
          className={MENU_ITEM}
          disabled={!text.trim()}
          onCopied={() => setIsOpen(false)}
        />
      </PopoverContent>
    </Popover>
  );
}
