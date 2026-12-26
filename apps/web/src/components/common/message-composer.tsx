'use client';

import { Send } from 'lucide-react';
import { useId, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/lib/use-draft';

export interface Draft {
  text: string;
  /** Nối vào cuối, không xoá chữ đang viết. */
  append: (more: string) => void;
  /** Bảng chọn câu có sẵn: mở bằng nút, hoặc gõ `/` khi ô còn trống. */
  picker: { isOpen: boolean; setIsOpen: (isOpen: boolean) => void };
  /** `id` của ô viết, để đưa con trỏ về đó. */
  inputId: string;
}

interface Props {
  /** Cuộc trò chuyện này, để giữ chữ viết dở. */
  threadId: string;
  label: string;
  /** Kết quả của `useMutation`. Trống khi không có cách nào gửi từ web. */
  send?: {
    mutate: (message: string, options: { onSuccess: () => void }) => void;
    isPending: boolean;
    isError: boolean;
  };
  /** Hàng đầu của khung, như chọn căn nhà đang nói tới. */
  before?: ReactNode;
  /** Công cụ dưới chỗ viết, cùng hàng với nút gửi: `ComposerTool`. */
  children?: (draft: Draft) => ReactNode;
}

/** Ô viết ở đáy cuộc trò chuyện. Gửi hỏng thì chữ vẫn còn. */
export function MessageComposer({ threadId, label, send, before, children }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useDraft(threadId);
  const [isPicking, setIsPicking] = useState(false);
  const append = (more: string) => setText(text.trim() ? `${text.trimEnd()}\n\n${more}` : more);
  const isWriting = Boolean(text.trim());
  const submit = send ? (
    <Button
      type="submit"
      size="icon"
      aria-label={t('sent.send')}
      title={t('sent.send')}
      loading={send.isPending}
      disabled={!isWriting}
      className="shrink-0 disabled:bg-surface-muted disabled:text-text-muted disabled:opacity-100"
    >
      {send.isPending ? null : <Send aria-hidden className="size-5 rtl:-scale-x-100" />}
    </Button>
  ) : null;
  return (
    <form
      data-writing={isWriting || undefined}
      className="group/composer flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        send?.mutate(text.trim(), { onSuccess: () => setText('') });
      }}
    >
      <FieldError>{send?.isError ? t('sent.failed') : null}</FieldError>
      {/* Một khung cho mọi thứ của lời sắp gửi. Ô viết không có viền riêng, nên khung sáng lên thay nó. */}
      <div className="@container rounded-xl border border-border-strong bg-surface p-1.5 -outline-offset-1 outline-focus has-[textarea:focus-visible]:outline-2">
        {before}
        <div className="flex items-end gap-1">
          <label htmlFor={id} className="sr-only">
            {label}
          </label>
          {/* Cao dần theo chữ, tới một mức thì cuộn bên trong. */}
          <Textarea
            id={id}
            rows={1}
            maxLength={3000}
            placeholder={label}
            value={text}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
                event.preventDefault();
                if (isWriting && !send?.isPending) event.currentTarget.form?.requestSubmit();
                return;
              }
              if (!children || event.key !== '/' || text) return;
              event.preventDefault();
              setIsPicking(true);
            }}
            className="field-sizing-content max-h-40 min-w-0 flex-1 resize-none border-0 bg-transparent px-2.5 outline-none!"
          />
          {children ? null : submit}
        </div>
        {children ? (
          <div className="flex items-center gap-1">
            {children({
              text,
              append,
              picker: { isOpen: isPicking, setIsOpen: setIsPicking },
              inputId: id,
            })}
            {submit ? <span className="ms-auto flex">{submit}</span> : null}
          </div>
        ) : null}
      </div>
    </form>
  );
}
