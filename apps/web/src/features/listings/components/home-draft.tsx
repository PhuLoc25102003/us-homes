'use client';

import type { CreateListingFields, CreateListingInput } from '@homes/shared';
import { useEffect, useState } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useDebouncedCallback } from 'use-debounce';
import { Button } from '@/components/ui/button';
import {
  clearHomeDraft,
  hasTyped,
  readHomeDraft,
  writeHomeDraft,
  type DraftDefaults,
} from '../home-draft';

const SAVE_AFTER_MS = 400;

interface Props {
  form: UseFormReturn<CreateListingFields, unknown, CreateListingInput>;
  userId: string;
  /** Đã lưu thành nhà thật thì thôi giữ nháp. */
  isSaved: boolean;
  /** Dựng lại form trống: `reset()` không xoá chữ trong ô chưa có giá trị mặc định. */
  onStartOver: () => void;
}

/** Giữ chữ đang gõ của nhà mới trong trình duyệt. Tách riêng để gõ phím không render lại cả form. */
export function HomeDraft({ form, userId, isSaved, onStartOver }: Props) {
  const { t } = useTranslation();
  const [isRestored, setIsRestored] = useState(false);
  const save = useDebouncedCallback(
    (values: Partial<CreateListingFields>, defaults: DraftDefaults) => {
      // Form trống vẫn có lúc bị báo là đã sửa; giữ lại thì lần sau hiện "bản nháp" rỗng.
      if (hasTyped(values, defaults)) writeHomeDraft(userId, values);
      else clearHomeDraft(userId);
    },
    SAVE_AFTER_MS,
    { flushOnExit: true },
  );

  useEffect(() => {
    const draft = readHomeDraft(userId);
    let isRestoring = draft !== null;
    const unsubscribe = form.subscribe({
      formState: { values: true, isDirty: true },
      callback: ({ values, isDirty, defaultValues }) => {
        if (isRestoring) setIsRestored(true);
        else if (isDirty) save(values, defaultValues ?? {});
      },
    });
    if (draft) form.reset({ ...form.getValues(), ...draft }, { keepDefaultValues: true });
    isRestoring = false;
    return unsubscribe;
  }, [form, userId, save]);

  useEffect(() => {
    if (!isSaved) return;
    save.cancel();
    clearHomeDraft(userId);
  }, [isSaved, save, userId]);

  return (
    <div role="status" className="empty:hidden">
      {isRestored && !isSaved ? (
        <div className="flex items-center justify-between gap-2 rounded-md bg-primary-soft py-2 ps-4 pe-2">
          <p className="min-w-0 max-w-[65ch]">{t('draft.restored')}</p>
          <Button
            variant="ghost"
            onClick={() => {
              save.cancel();
              clearHomeDraft(userId);
              onStartOver();
            }}
          >
            {t('draft.startOver')}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
