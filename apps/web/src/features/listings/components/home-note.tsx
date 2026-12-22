'use client';

import { SAVED_HOME_NOTE_MAX, type SavedHome } from '@homes/shared';
import { NotebookPen } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedCallback } from 'use-debounce';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useSaveNote } from '../hooks';

const SAVE_AFTER_MS = 800;
/** Chỉ đếm chữ khi sắp hết chỗ. */
const COUNT_FROM = 400;

/** Ghi chú riêng của một nhà đã lưu, tự lưu khi ngừng gõ. Chưa có ghi chú thì chỉ là một nút. */
export function HomeNote({ home }: { home: Pick<SavedHome, 'id' | 'addressLine' | 'note'> }) {
  const { t } = useTranslation();
  const [isOpen, setIsOpen] = useState(false);
  if (isOpen || home.note) return <NoteField home={home} autoFocus={isOpen} />;
  return (
    <Button variant="ghost" className="px-2" onClick={() => setIsOpen(true)}>
      <NotebookPen aria-hidden className="size-5" />
      {t('note.add')} <span className="sr-only">{home.addressLine}</span>
    </Button>
  );
}

function NoteField({
  home,
  autoFocus,
}: {
  home: Pick<SavedHome, 'id' | 'addressLine' | 'note'>;
  autoFocus: boolean;
}) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState(home.note);
  const save = useSaveNote(home.id);
  const autosave = useDebouncedCallback((note: string) => save.mutate(note), SAVE_AFTER_MS, {
    flushOnExit: true,
  });

  let status = t('note.private');
  if (save.isPending) status = t('note.saving');
  else if (save.isSuccess) status = t('note.saved');
  return (
    <div className="flex w-full flex-col gap-1 px-1">
      <label htmlFor={id} className="text-small font-medium">
        {t('note.label')} <span className="sr-only">{home.addressLine}</span>
      </label>
      <Textarea
        id={id}
        rows={2}
        autoFocus={autoFocus}
        maxLength={SAVED_HOME_NOTE_MAX}
        aria-describedby={`${id}-status`}
        className="field-sizing-content resize-none"
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          autosave(event.target.value.trim());
        }}
        onBlur={() => autosave.flush()}
      />
      <div className="flex flex-wrap items-center justify-between gap-x-3 text-small text-text-muted">
        <p id={`${id}-status`} role="status">
          {save.isError ? <span className="text-danger">{t('note.failed')}</span> : status}
        </p>
        {text.length >= COUNT_FROM ? (
          <p>{t('note.left', { count: SAVED_HOME_NOTE_MAX - text.length })}</p>
        ) : null}
        {save.isError ? (
          <Button variant="ghost" onClick={() => save.mutate(text.trim())}>
            {t('states.retry')}
          </Button>
        ) : null}
      </div>
    </div>
  );
}
