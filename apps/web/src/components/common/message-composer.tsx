'use client';

import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  label: string;
  /** Kết quả của `useMutation`. */
  send: {
    mutate: (message: string, options: { onSuccess: () => void }) => void;
    isPending: boolean;
    isError: boolean;
  };
}

/** Ô viết ở đáy cuộc trò chuyện. Gửi hỏng thì chữ vẫn còn. */
export function MessageComposer({ label, send }: Props) {
  const { t } = useTranslation();
  const id = useId();
  const [text, setText] = useState('');
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault();
        send.mutate(text.trim(), { onSuccess: () => setText('') });
      }}
    >
      <FieldError>{send.isError ? t('sent.failed') : null}</FieldError>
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
        <Button type="submit" loading={send.isPending} disabled={!text.trim()}>
          <Send aria-hidden className="size-5 rtl:-scale-x-100" />
          {t('sent.send')}
        </Button>
      </div>
    </form>
  );
}
