'use client';

import type { Lead } from '@homes/shared';
import { Copy, MessageSquare, Reply, Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useLeadFollowUp, useReplyLead } from '../hooks';

const TEMPLATES = ['blank', 'available', 'askTime', 'checkIn', 'gone'] as const;
type Template = (typeof TEMPLATES)[number];

/** `sms:` trên iPhone cần `&body=`, máy khác cần `?body=`; `?&body=` chạy được ở cả hai. */
const smsUrl = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`;

/** Trả lời khách bằng mail gửi từ web, hoặc tin nhắn từ điện thoại của agent. Có sẵn vài câu mở đầu. */
export function ReplyDraft({ lead, sender }: { lead: Lead; sender: string }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button aria-label={t('reply.writeTo', { name: lead.name })}>
          <Reply aria-hidden className="size-5 rtl:-scale-x-100" />
          {t('reply.write')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="font-display text-h1 font-light break-words">
          {t('reply.title', { name: lead.name })}
        </DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">
          {t(lead.email ? 'reply.hint' : 'reply.hintNoEmail')}
        </DialogDescription>
        <Draft lead={lead} sender={sender} onSent={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Draft({ lead, sender, onSent }: { lead: Lead; sender: string; onSent: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const followUp = useLeadFollowUp(lead.id);
  const reply = useReplyLead(lead);
  const { name, email, phone, contactConsent, listing, status } = lead;
  const address = `${listing.addressLine}, ${listing.city}`;
  const textOf = (template: Template) =>
    template === 'blank'
      ? ''
      : [
          t('reply.hello', { name }),
          t(`reply.templates.${template}.text`, { address }),
          sender,
        ].join('\n\n');
  // Đang nói chuyện dở thì không chào lại từ đầu.
  const [template, setTemplate] = useState<Template>(lead.replyCount > 0 ? 'blank' : 'available');
  const [text, setText] = useState(() => textOf(template));

  /** Mở ứng dụng gửi tin là đã trả lời khách. */
  const markContacted = () => {
    if (status === 'new') {
      followUp.mutate(
        { next: { status: 'contacted' }, previous: { status } },
        { onError: () => toast.error(t('inbox.updateFailed')) },
      );
    }
    onSent();
  };
  const send = () =>
    reply.mutate(text.trim(), {
      onSuccess: ({ emailed }) => {
        toast.success(emailed ? t('reply.sent', { email }) : t('reply.sentOnSite', { name }));
        onSent();
      },
    });
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success(t('reply.copied'));
    } catch {
      toast.error(t('reply.copyFailed'));
    }
  };
  return (
    <div className="mt-6 flex flex-col gap-4">
      <Field>
        <FieldLabel htmlFor={`${id}-template`}>{t('reply.pick')}</FieldLabel>
        <Select
          id={`${id}-template`}
          value={template}
          options={TEMPLATES.map((value) => ({
            value,
            label: t(`reply.templates.${value}.label`),
          }))}
          onValueChange={(value) => {
            const next = TEMPLATES.find((item) => item === value);
            if (!next) return;
            setTemplate(next);
            setText(textOf(next));
          }}
        />
      </Field>
      <Field>
        <FieldLabel htmlFor={id}>{t('reply.text')}</FieldLabel>
        <Textarea
          id={id}
          rows={9}
          maxLength={3000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <FieldError>{reply.isError ? t('reply.failed') : null}</FieldError>
      <div className="flex flex-wrap gap-2 max-sm:*:flex-auto">
        {email ? (
          <Button loading={reply.isPending} disabled={!text.trim()} onClick={send}>
            <Send aria-hidden className="size-5 rtl:-scale-x-100" />
            {t('reply.email')}
          </Button>
        ) : null}
        {phone && contactConsent ? (
          <Button asChild variant="secondary">
            <a href={smsUrl(phone, text)} onClick={markContacted}>
              <MessageSquare aria-hidden className="size-5" />
              {t('reply.sms')}
            </a>
          </Button>
        ) : null}
        <Button variant="secondary" onClick={() => void copy()}>
          <Copy aria-hidden className="size-5" />
          {t('reply.copy')}
        </Button>
      </div>
      {phone && !contactConsent ? (
        <p className="text-small text-text-muted">{t('reply.noTexts')}</p>
      ) : null}
    </div>
  );
}
