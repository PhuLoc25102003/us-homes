'use client';

import {
  LEAD_OUTCOMES,
  LEAD_STATUSES,
  type FollowUp as FollowUpData,
  type LeadOutcome,
} from '@homes/shared';
import { NotebookPen, Pencil, Plus } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import type { useFollowUp } from '@/lib/use-follow-up';
import { Reminder } from './reminder';
import { WORK_ROW } from './work-row';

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
    // Theo bề rộng của khung chứa: cũng đứng trong cột thông tin hẹp ở màn rộng.
    <div className="@container mt-2 flex flex-col gap-3">
      <fieldset className="flex rounded-full bg-surface-muted p-1 @md:self-start">
        <legend className="sr-only">{t('inbox.statusOf', { about })}</legend>
        {LEAD_STATUSES.map((value) => (
          <label
            key={value}
            className="inline-flex min-h-11 cursor-pointer items-center flex-auto justify-center rounded-full px-2 text-small text-text-muted @md:px-5 outline-offset-2 outline-focus transition-colors hover:text-text has-checked:bg-surface has-checked:font-medium has-checked:text-text has-checked:shadow-sm has-focus-visible:outline-3"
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
      {status === 'closed' && outcome !== undefined ? (
        <Field className="max-w-full self-start @md:flex-row @md:items-center @md:gap-3">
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
      {/* Mỗi việc một hàng trọn vẹn, nên chữ dài ở ngôn ngữ nào cũng không rớt dòng. */}
      <div className="flex max-w-[65ch] flex-col divide-y divide-border rounded-xl border border-border *:p-1">
        <div>
          {draft !== null ? (
            <form
              className="flex flex-col gap-3 p-2"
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
                <Button variant="ghost" onClick={() => setDraft(null)}>
                  {t('inbox.cancelNote')}
                </Button>
              </div>
            </form>
          ) : note ? (
            <div className="flex items-start gap-3 ps-3">
              <NotebookPen aria-hidden className="mt-3 size-5 shrink-0 text-primary" />
              <p className="min-w-0 flex-1 py-3 text-small break-words whitespace-pre-line">
                <span className="sr-only">{t('inbox.note')}: </span>
                {note}
              </p>
              <Button
                variant="ghost"
                size="icon"
                className="shrink-0 rounded-lg text-text-muted"
                aria-label={t('inbox.editNoteOf', { about })}
                title={t('inbox.editNote')}
                onClick={() => setDraft(note)}
              >
                <Pencil aria-hidden className="size-4" />
              </Button>
            </div>
          ) : (
            <Button
              variant="ghost"
              className={WORK_ROW}
              aria-label={t('inbox.addNoteOf', { about })}
              onClick={() => setDraft('')}
            >
              <NotebookPen aria-hidden className="size-5 shrink-0" />
              <span className="min-w-0 flex-1">{t('inbox.addNote')}</span>
              <Plus aria-hidden className="size-4 shrink-0" />
            </Button>
          )}
        </div>
        <div>
          <Reminder about={about} remindOn={remindOn} followUp={followUp} />
        </div>
      </div>
    </div>
  );
}
