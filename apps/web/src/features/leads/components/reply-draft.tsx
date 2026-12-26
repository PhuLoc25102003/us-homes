'use client';

import type { Thread, ThreadLead, Turn } from '@homes/shared';
import { Copy, Ellipsis, MailWarning, MessageSquare, Phone } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { ComposerTool } from '@/components/common/composer-tool';
import { MessageComposer } from '@/components/common/message-composer';
import { StartingTexts } from '@/components/common/starting-texts';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLeadFollowUp, useReplyLead, useRetryMail, useTurns } from '../hooks';
import { AboutHome, useAboutHome } from './about-home';
import { SendHomes } from './send-homes';
import { SetTour } from './set-tour';

const TEMPLATES = ['available', 'askTime', 'checkIn', 'gone'] as const;

/** `sms:` trên iPhone cần `&body=`, máy khác cần `?body=`; `?&body=` chạy được ở cả hai. */
const smsUrl = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`;

interface Props {
  thread: Thread;
  /** Ký cuối câu soạn sẵn, khi agent nhắn từ điện thoại của mình. */
  sender: string;
  /** Tin đang nói tới. Bỏ trống thì là tin khách vừa viết. */
  about?: string;
}

/** Trả lời khách ngay dưới cuộc trò chuyện: web gửi mail, hoặc agent tự nhắn từ điện thoại. */
export function ReplyDraft({ thread, sender, about: aboutId }: Props) {
  const { t } = useTranslation();
  const { id, name, leads } = thread;
  const turns = useTurns(id).data?.pages[0]?.data ?? [];
  const asked = turns.find(
    (turn) => turn.kind === 'asked' || (turn.kind === 'said' && turn.fromClient),
  );
  const about = useAboutHome(leads, aboutId ?? asked?.leadId);
  const { lead } = about;
  const reply = useReplyLead(id, lead.id);
  const { email, phone, contactConsent, listing } = lead;
  const canText = Boolean(phone && contactConsent);
  const address = `${listing.addressLine}, ${listing.city}`;
  const extras = (
    <>
      <SendHomes client={{ id: lead.id, name }} />
      {listing.isRemoved ? null : <SetTour key={lead.id} lead={lead} name={name} />}
    </>
  );
  // Không gửi được mail, cũng không được nhắn tin: chỉ còn gọi điện, nên không có ô viết.
  if (!email && !canText) {
    return (
      <div className="flex flex-col gap-2">
        <AboutHome {...about} />
        <p className="text-small text-text-muted">{t('reply.noTexts')}</p>
        <div className="@container flex items-center gap-1">
          {phone ? (
            <Button asChild>
              <a href={`tel:${phone}`}>
                <Phone aria-hidden className="size-5" />
                {t('reply.call')}
              </a>
            </Button>
          ) : null}
          {extras}
        </div>
      </div>
    );
  }
  /**
   * Mail tự có lời chào và chữ ký. Nhắn từ điện thoại thì phải có sẵn, trừ khi đang viết dở.
   */
  const builtIn = (hasStarted: boolean) =>
    TEMPLATES.map((template) => {
      const text = t(`reply.templates.${template}.text`, { address });
      return {
        label: t(`reply.templates.${template}.label`),
        text: email || hasStarted ? text : [t('reply.hello', { name }), text, sender].join('\n\n'),
      };
    });
  return (
    <MessageComposer
      threadId={id}
      label={t('reply.writeTo', { name })}
      before={
        <>
          <AboutHome {...about} />
          {email ? null : (
            <p className="px-2.5 pt-1.5 text-tiny text-text-muted">{t('reply.hintNoEmail')}</p>
          )}
        </>
      }
      send={email ? reply : undefined}
    >
      {(draft) => (
        <>
          <StartingTexts
            draft={draft}
            subject={{ name, address }}
            builtIn={builtIn(Boolean(draft.text.trim()))}
          />
          {extras}
          {canText ? <OtherWays lead={lead} name={name} text={draft.text} /> : null}
          {!canText && draft.text.trim() ? <CopyTool text={draft.text} /> : null}
          {/* Chỉ cần biết khi sắp gửi, và lúc đó công cụ đã thu lại nên vừa chỗ. */}
          {email ? (
            <p className="hidden min-w-0 flex-1 px-1 text-tiny leading-tight text-text-muted @min-[26rem]:group-data-writing/composer:block">
              {t('reply.hint')}
            </p>
          ) : null}
        </>
      )}
    </MessageComposer>
  );
}

/** Mail của lời này không đi được: khách chưa chắc đã đọc. */
export function MailFailed({
  threadId,
  turn,
}: {
  threadId: string;
  turn: Pick<Turn, 'id' | 'leadId'>;
}) {
  const { t } = useTranslation();
  const retry = useRetryMail(threadId);
  return (
    <p className="mt-1 flex max-w-full flex-wrap items-center justify-end gap-x-2 text-small text-danger">
      <MailWarning aria-hidden className="size-5 shrink-0" />
      {t('reply.mailFailed')}
      <Button
        variant="ghost"
        loading={retry.isPending}
        onClick={() => retry.mutate(turn, { onError: () => toast.error(t('reply.saved.failed')) })}
      >
        {t('reply.mailRetry')}
      </Button>
    </p>
  );
}

const MENU_ITEM = 'w-full justify-start rounded-md text-start';

/** Chép chữ đang viết để dán sang ứng dụng khác. */
function useCopyText(text: string, onCopied?: () => void) {
  const { t } = useTranslation();
  return async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('reply.copied'));
      onCopied?.();
    } catch {
      toast.error(t('reply.copyFailed'));
    }
  };
}

function CopyTool({ text }: { text: string }) {
  const { t } = useTranslation();
  const copy = useCopyText(text);
  return <ComposerTool icon={Copy} name={t('reply.copy')} onClick={() => void copy()} />;
}

/** Khách cho phép nhắn tin: nhắn từ điện thoại của agent, hoặc chép chữ đi nơi khác. */
function OtherWays({ lead, name, text }: { lead: ThreadLead; name: string; text: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  const { id, phone, status } = lead;
  const followUp = useLeadFollowUp(id);
  const copy = useCopyText(text, () => setIsOpen(false));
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
        <ComposerTool icon={Ellipsis} name={t('reply.moreOf', { name })} />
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
        <Button
          variant="ghost"
          className={MENU_ITEM}
          disabled={!text.trim()}
          onClick={() => void copy()}
        >
          <Copy aria-hidden className="size-5" />
          {t('reply.copy')}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
