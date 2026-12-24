'use client';

import type { Lead } from '@homes/shared';
import { Copy, Mail, MessageSquare, PenLine } from 'lucide-react';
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
import { Field, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useLeadFollowUp } from '../hooks';

const TEMPLATES = ['available', 'askTime', 'checkIn', 'gone'] as const;
type Template = (typeof TEMPLATES)[number];

/** `sms:` trên iPhone cần `&body=`, máy khác cần `?body=`; `?&body=` chạy được ở cả hai. */
const smsUrl = (phone: string, text: string) => `sms:${phone}?&body=${encodeURIComponent(text)}`;
const mailUrl = (email: string, subject: string, text: string) =>
  `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`;

/** Soạn sẵn câu trả lời có tên khách và địa chỉ. Gửi từ email hay điện thoại của chính agent. */
export function ReplyDraft({ lead }: { lead: Lead }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        <Button variant="secondary" aria-label={t('reply.writeTo', { name: lead.name })}>
          <PenLine aria-hidden className="size-5" />
          {t('reply.write')}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogTitle className="font-display text-h1 font-light break-words">
          {t('reply.title', { name: lead.name })}
        </DialogTitle>
        <DialogDescription className="mt-2 text-text-muted">{t('reply.hint')}</DialogDescription>
        <Draft lead={lead} onSent={() => setIsOpen(false)} />
      </DialogContent>
    </Dialog>
  );
}

function Draft({ lead, onSent }: { lead: Lead; onSent: () => void }) {
  const { t } = useTranslation();
  const id = useId();
  const followUp = useLeadFollowUp(lead.id);
  const { name, email, phone, contactConsent, listing, agent, status } = lead;
  const address = `${listing.addressLine}, ${listing.city}`;
  const textOf = (template: Template) =>
    [
      t('reply.hello', { name }),
      t(`reply.templates.${template}.text`, { address }),
      ...(agent ? [agent.name] : []),
    ].join('\n\n');
  const [template, setTemplate] = useState<Template>('available');
  const [text, setText] = useState(() => textOf('available'));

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
          maxLength={1000}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </Field>
      <div className="flex flex-wrap gap-2 max-sm:*:flex-auto">
        {email ? (
          <Button asChild>
            <a href={mailUrl(email, t('reply.subject', { address }), text)} onClick={markContacted}>
              <Mail aria-hidden className="size-5" />
              {t('reply.email')}
            </a>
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
