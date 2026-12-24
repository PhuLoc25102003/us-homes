'use client';

import {
  LEAD_OUTCOMES,
  LEAD_STATUSES,
  type FollowUp as FollowUpData,
  type LeadOutcome,
} from '@homes/shared';
import { NotebookPen } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { useFollowUp } from '@/lib/use-follow-up';
import { Reminder } from './reminder';

const MAX_NOTE = 1000;

interface Props extends FollowUpData {
  /** Chỉ khách mua mới có kết quả. Trống là loại tin không có. */
  outcome?: LeadOutcome | null;
  /** Tên khách hoặc địa chỉ, để người dùng trình đọc màn hình biết đang đổi tin nào. */
  about: string;
  followUp: ReturnType<typeof useFollowUp>;
}

/** Trạng thái, ghi chú nội bộ và ngày gọi lại của một tin. */
export function FollowUp({ about, status, outcome, note, remindOn, followUp }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const onError = () => toast.error(t('inbox.updateFailed'));

  return (
    <div className="flex flex-col mt-2 gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <fieldset className="flex rounded-full max-sm:w-full bg-surface-muted p-1">
          <legend className="sr-only">{t('inbox.statusOf', { about })}</legend>
          {LEAD_STATUSES.map((value) => (
            <label
              key={value}
              className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-full px-4 text-small max-sm:flex-auto max-sm:px-2 text-text-muted outline-offset-2 outline-focus transition-colors hover:text-text has-checked:bg-surface has-checked:font-medium has-checked:text-text has-checked:shadow-sm has-focus-visible:outline-3"
            >
              <input
                type="radio"
                name={`${id}-status`}
                className="sr-only"
                checked={value === status}
                onChange={() =>
                  followUp.mutate(
                    // Mở lại thì kết quả cũ không còn đúng.
                    outcome === undefined
                      ? { next: { status: value }, previous: { status } }
                      : {
                          next: { status: value, outcome: null },
                          previous: { status, outcome },
                        },
                    { onError },
                  )
                }
              />
              {t(`inbox.status.${value}`)}
            </label>
          ))}
        </fieldset>
        <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1">
          {draft === null ? (
            <Button
              variant="ghost"
              onClick={() => setDraft(note)}
              aria-label={t(note ? 'inbox.editNoteOf' : 'inbox.addNoteOf', { about })}
            >
              <NotebookPen aria-hidden className="size-5" />
              {t(note ? 'inbox.editNote' : 'inbox.addNote')}
            </Button>
          ) : null}
          <Reminder about={about} remindOn={remindOn} followUp={followUp} />
        </div>
      </div>
      {status === 'closed' && outcome !== undefined ? (
        <Field className="max-w-full self-start sm:flex-row sm:items-center sm:gap-3">
          <FieldLabel htmlFor={`${id}-outcome`}>
            <span aria-hidden>{t('results.ask')}</span>
            <span className="sr-only">{t('results.askOf', { about })}</span>
          </FieldLabel>
          <Select
            id={`${id}-outcome`}
            shape="pill"
            className="max-w-full"
            value={outcome ?? ''}
            onValueChange={(value) =>
              followUp.mutate(
                { next: { outcome: value || null }, previous: { outcome } },
                { onError },
              )
            }
            options={[
              { value: '', label: t('results.none') },
              ...LEAD_OUTCOMES.map((value) => ({ value, label: t(`results.outcome.${value}`) })),
            ]}
          />
        </Field>
      ) : null}
      {draft === null ? (
        note && (
          <p className="max-w-[65ch] border-s-2 border-border-strong ps-3 text-small break-words whitespace-pre-line text-text-muted">
            <span className="sr-only">{t('inbox.note')}: </span>
            {note}
          </p>
        )
      ) : (
        <form
          className="flex max-w-[65ch] flex-col gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            followUp.mutate(
              { next: { note: draft.trim() }, previous: { note } },
              { onSuccess: () => setDraft(null), onError },
            );
          }}
        >
          <Field>
            <FieldLabel htmlFor={`${id}-note`}>{t('inbox.noteLabel')}</FieldLabel>
            <Textarea
              id={`${id}-note`}
              rows={3}
              maxLength={MAX_NOTE}
              autoFocus
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
            />
          </Field>
          <div className="flex gap-2">
            <Button type="submit" loading={followUp.isPending}>
              {t('inbox.saveNote')}
            </Button>
            <Button variant="secondary" onClick={() => setDraft(null)}>
              {t('inbox.cancelNote')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
