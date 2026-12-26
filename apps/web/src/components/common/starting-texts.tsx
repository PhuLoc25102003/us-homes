'use client';

import { MAX_SAVED_REPLIES } from '@homes/shared';
import { BookmarkPlus, TextQuote, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Command, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { fillIn, toReusable, type Subject } from '@/lib/starting-text';
import { useRemoveSavedReply, useSavedReplies, useSaveReply } from '@/lib/use-saved-replies';
import { ComposerTool } from './composer-tool';
import type { Draft } from './message-composer';

interface Props {
  draft: Draft;
  subject: Subject;
  /** Câu soạn sẵn của web, đứng sau câu tự lưu. */
  builtIn?: { label: string; text: string }[];
}

const HEADING = 'px-3 pt-2 pb-1 text-tiny font-medium text-text-muted';

/** Chọn một câu có sẵn, hoặc lưu câu vừa viết để lần sau dùng lại. */
export function StartingTexts({ draft, subject, builtIn = [] }: Props) {
  const { t } = useTranslation();
  const { text, append, picker, inputId } = draft;
  const saved = useSavedReplies();
  const save = useSaveReply();
  const remove = useRemoveSavedReply();
  const [isEditing, setIsEditing] = useState(false);
  // Chủ nhà gửi yêu cầu không để lại tên, nên câu cần tên thì không dùng được ở đó.
  const own = (saved.data ?? []).filter(
    (reply) => subject.name || !/\{(name|firstName)\}/.test(reply.text),
  );
  const setIsOpen = (isOpen: boolean) => {
    picker.setIsOpen(isOpen);
    setIsEditing(false);
    save.reset();
  };
  const pick = (next: string) => {
    append(next);
    setIsOpen(false);
  };
  const onSave = () =>
    save.mutate(toReusable(text, subject), {
      onSuccess: () => {
        toast.success(t('reply.saved.done'));
        setIsOpen(false);
      },
    });
  const showsList = !isEditing || own.length === 0;
  return (
    <Popover open={picker.isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <ComposerTool
          icon={TextQuote}
          name={t('reply.pick')}
          short={t('reply.tool.text')}
          className="rtl:[&_svg]:-scale-x-100"
        />
      </PopoverTrigger>
      <PopoverContent
        aria-label={t('reply.pick')}
        // Đóng ngay, không mờ dần: gõ `/` mở lại liền thì Radix mới đưa focus vào danh sách.
        className="flex w-96 flex-col p-0 data-[state=closed]:animate-none"
        // Mũi tên và Enter chạy ngay khi mở, mà điện thoại không bật bàn phím.
        onOpenAutoFocus={(event) => {
          const list =
            event.currentTarget instanceof HTMLElement
              ? event.currentTarget.querySelector<HTMLElement>('[cmdk-root]')
              : null;
          if (!list) return;
          event.preventDefault();
          list.focus();
        }}
        // Chèn xong là viết tiếp được ngay.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          const input = document.getElementById(inputId);
          if (!(input instanceof HTMLTextAreaElement)) return;
          input.focus();
          input.setSelectionRange(input.value.length, input.value.length);
        }}
      >
        {showsList ? (
          <Command label={t('reply.pick')} className="outline-none!">
            <CommandList label={t('reply.pick')}>
              {own.length > 0 ? (
                <p role="presentation" className={HEADING}>
                  {t('reply.saved.title')}
                </p>
              ) : null}
              {own.map(({ id, text: template }) => {
                const filled = fillIn(template, subject);
                return (
                  <CommandItem key={id} value={id} onSelect={() => pick(filled)}>
                    <span dir="auto" className="line-clamp-2 text-small break-words">
                      {filled}
                    </span>
                  </CommandItem>
                );
              })}
              {own.length > 0 && builtIn.length > 0 ? (
                <p role="presentation" className={HEADING}>
                  {t('reply.saved.ready')}
                </p>
              ) : null}
              {builtIn.map(({ label, text: ready }) => (
                <CommandItem key={label} value={label} onSelect={() => pick(ready)}>
                  {label}
                </CommandItem>
              ))}
              {own.length === 0 && builtIn.length === 0 ? (
                <p role="presentation" className="px-3 py-2 text-small text-text-muted">
                  {t('reply.saved.empty')}
                </p>
              ) : null}
            </CommandList>
          </Command>
        ) : (
          <ul className="max-h-80 overflow-y-auto p-2">
            {own.map(({ id, text: template }) => {
              const filled = fillIn(template, subject);
              return (
                <li key={id} className="flex items-center gap-2 ps-3">
                  <span dir="auto" className="line-clamp-2 min-w-0 flex-1 text-small break-words">
                    {filled}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={t('reply.saved.remove', { text: filled.slice(0, 60) })}
                    loading={remove.isPending && remove.variables === id}
                    onClick={() =>
                      remove.mutate(id, { onError: () => toast.error(t('reply.saved.failed')) })
                    }
                  >
                    <Trash2 aria-hidden className="size-5" />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <div className="flex flex-col gap-1 border-t border-border p-2">
          <Button
            variant="ghost"
            className="h-auto min-h-11 w-full justify-start rounded-md px-3 text-start whitespace-normal"
            disabled={!text.trim()}
            loading={save.isPending}
            onClick={onSave}
          >
            <BookmarkPlus aria-hidden className="size-5" />
            {t('reply.saved.add')}
          </Button>
          <p role="status" className="px-3 text-small text-text-muted empty:hidden">
            {saved.isError ? t('reply.saved.loadFailed') : null}
            {save.isError
              ? t(save.isFull ? 'reply.saved.full' : 'reply.saved.failed', {
                  max: MAX_SAVED_REPLIES,
                })
              : null}
          </p>
          <div className="flex items-center justify-between gap-3 ps-3">
            <p className="py-2 text-tiny text-text-muted">
              {t(text.trim() ? 'reply.saved.addHint' : 'reply.saved.slashHint')}
            </p>
            {own.length > 0 ? (
              <Button
                variant="ghost"
                className="shrink-0 px-3 text-small"
                onClick={() => setIsEditing(!isEditing)}
              >
                {t(isEditing ? 'reply.saved.finish' : 'reply.saved.edit')}
              </Button>
            ) : null}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
