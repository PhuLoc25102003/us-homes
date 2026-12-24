'use client';

import { SAVED_HOME_NOTE_MAX, type SavedHome } from '@homes/shared';
import { NotebookPen } from 'lucide-react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDebouncedCallback } from 'use-debounce';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { useSaveNote } from '../hooks';

const SAVE_AFTER_MS = 800;
/** Đóng ngay lúc rời ô thì trang xê dịch giữa cú bấm, làm trượt nút khách đang bấm. */
const CLOSE_AFTER_MS = 200;
/** Chỉ đếm chữ khi sắp hết chỗ. */
const COUNT_FROM = 400;

/**
 * Ghi chú riêng của một nhà đã lưu, tự lưu khi ngừng gõ. Bình thường chỉ là một nút hoặc chữ đã ghi;
 * bấm vào thì thành ô nhập, rời ô thì thu lại. Lưu hỏng thì ô vẫn mở để thử lại.
 */
export function HomeNote({ home }: { home: Pick<SavedHome, 'id' | 'addressLine' | 'note'> }) {
  const { t } = useTranslation();
  const id = useId();
  const opener = useRef<HTMLButtonElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [text, setText] = useState(home.note);
  const save = useSaveNote(home.id);
  const autosave = useDebouncedCallback((note: string) => save.mutate(note), SAVE_AFTER_MS, {
    flushOnExit: true,
  });
  const closeSoon = useDebouncedCallback(() => setIsOpen(false), CLOSE_AFTER_MS);

  if (!isOpen && !save.isError) {
    const note = text.trim();
    return (
      <Button
        ref={opener}
        variant="ghost"
        className="h-auto min-w-0 justify-start self-start justify-self-start px-2 py-2 text-start whitespace-normal"
        onClick={() => setIsOpen(true)}
      >
        <NotebookPen aria-hidden className="size-5 shrink-0" />
        {note ? (
          <span className="line-clamp-2 min-w-0 font-normal break-words">{note}</span>
        ) : (
          t('note.add')
        )}{' '}
        <span className="sr-only">
          {note ? `${t('note.edit')}, ` : ''}
          {home.addressLine}
        </span>
      </Button>
    );
  }

  const close = () => {
    autosave.flush();
    setIsOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  };
  let status = t('note.private');
  if (save.isPending) status = t('note.saving');
  else if (save.isSuccess) status = t('note.saved');
  return (
    <div
      className="flex w-full flex-col gap-1 self-start px-1 pt-1"
      onFocus={() => closeSoon.cancel()}
      onBlur={() => {
        autosave.flush();
        closeSoon();
      }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') close();
      }}
    >
      <label htmlFor={id} className="text-small font-medium">
        {t('note.label')} <span className="sr-only">{home.addressLine}</span>
      </label>
      <Textarea
        id={id}
        rows={2}
        autoFocus={isOpen}
        maxLength={SAVED_HOME_NOTE_MAX}
        aria-describedby={`${id}-status`}
        className="field-sizing-content scroll-mb-32 resize-none"
        value={text}
        onFocus={({ target }) => target.setSelectionRange(target.value.length, target.value.length)}
        onChange={(event) => {
          setText(event.target.value);
          autosave(event.target.value.trim());
        }}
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
        ) : (
          <Button variant="ghost" onClick={close}>
            {t('note.done')}
          </Button>
        )}
      </div>
    </div>
  );
}
