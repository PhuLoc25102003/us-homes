'use client';

import { Send } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';
import { useDraft } from '@/lib/use-draft';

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
  /** Hàng công cụ dưới ô viết. */
  children?: (draft: { text: string; setText: (next: string) => void }) => ReactNode;
}

/** Ô viết ở đáy cuộc trò chuyện. Gửi hỏng thì chữ vẫn còn. */
export function MessageComposer({ threadId, label, send, children }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useDraft(threadId);
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        send?.mutate(text.trim(), { onSuccess: () => setText('') });
      }}
    >
      <FieldError>{send?.isError ? t('sent.failed') : null}</FieldError>
      <div className="flex items-end gap-2">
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
          className="field-sizing-content max-h-40 resize-none"
        />
        {send ? (
          <Button type="submit" loading={send.isPending} disabled={!text.trim()}>
            <Send aria-hidden className="size-5 rtl:-scale-x-100" />
            <span className="max-sm:sr-only">{t('sent.send')}</span>
          </Button>
        ) : null}
      </div>
      {children?.({ text, setText })}
    </form>
  );
}
