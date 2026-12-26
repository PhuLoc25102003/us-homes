'use client';

import { CircleAlert } from 'lucide-react';
import { useEffect, useEffectEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

/**
 * Báo thiếu ngay khi rời ô, không đợi bấm gửi; đang sửa thì lỗi tự mất. Chậm một chút để dòng lỗi không đẩy
 * nút đi đúng lúc đang bấm. Bấm gửi thì `FormProblems` đưa tới ô đầu tiên theo thứ tự nhìn thấy.
 */
export const LONG_FORM = {
  mode: 'onTouched',
  delayError: 300,
  shouldFocusError: false,
} as const;

export interface FormProblem {
  /** `id` của ô, hoặc của khung có ô sai ở trong. */
  id: string;
  label: string;
}

/** Đưa ô vào giữa màn hình, để header và thanh nút dính ở đáy không che mất. */
function goTo(id: string) {
  const place = document.getElementById(id);
  const target = place?.matches('input, button, textarea')
    ? place
    : place?.querySelector<HTMLElement>('[aria-invalid=true]');
  target?.focus({ preventScroll: true });
  target?.scrollIntoView({ block: 'center' });
}

/**
 * Các ô còn thiếu hoặc sai của một form dài, bấm vào là tới đúng ô. Đặt cạnh nút gửi, chỉ hiện sau lần gửi
 * hỏng đầu tiên. Form ngắn thì dòng lỗi dưới ô là đủ. Dùng cùng `LONG_FORM`.
 */
export function FormProblems({
  problems,
  attempts,
  isOneRow = false,
}: {
  /** Xếp theo thứ tự trên màn hình. */
  problems: FormProblem[];
  /** `submitCount` của form: mỗi lần gửi hỏng thì tới ô đầu tiên. */
  attempts: number;
  /** Nằm trong thanh dính ở đáy: màn hẹp thì vuốt ngang, để không che mất form. */
  isOneRow?: boolean;
}) {
  const { t } = useTranslation();
  const goToFirst = useEffectEvent(() => {
    if (problems[0]) goTo(problems[0].id);
  });
  useEffect(() => {
    if (attempts > 0) goToFirst();
  }, [attempts]);

  if (attempts === 0 || problems.length === 0) return null;
  return (
    <div role="group" aria-label={t('form.problems')} className="flex items-start gap-2 text-small">
      <CircleAlert aria-hidden className="mt-3 size-5 shrink-0 text-danger" />
      <div
        className={cn(
          'flex min-w-0 flex-wrap gap-x-4',
          isOneRow && 'max-sm:flex-nowrap max-sm:overflow-x-auto max-sm:*:shrink-0',
        )}
      >
        <p aria-hidden className="inline-flex min-h-11 items-center font-semibold text-danger">
          {t('form.problems')}
        </p>
        {problems.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            onClick={() => goTo(id)}
            className="inline-flex min-h-11 cursor-pointer items-center text-start underline underline-offset-4"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}
