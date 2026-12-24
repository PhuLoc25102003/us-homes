'use client';

import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { AreaPhoto } from '../area-photos';

/** Tên tác giả ảnh CC BY đang dùng. Màu chữ mặc định cho nền tối. Không có ảnh nào cần ghi thì ẩn. */
export function PhotoCredits({
  photos,
  className,
}: {
  photos: (AreaPhoto | null)[];
  className?: string;
}) {
  const { t } = useTranslation();
  const credits = photos.flatMap((photo) => photo?.credit ?? []);
  if (credits.length === 0) return null;
  return (
    <p className={cn('text-tiny text-brand-muted', className)}>
      {t('home.photoCredits')}{' '}
      {credits.map(({ author, url }, index) => (
        <span key={url}>
          {index > 0 ? ', ' : ''}
          <a href={url} className="underline underline-offset-2">
            <bdi>{author}</bdi>
          </a>
        </span>
      ))}{' '}
      <a
        href="https://creativecommons.org/licenses/by/2.0/"
        className="underline underline-offset-2"
      >
        (CC BY 2.0)
      </a>
    </p>
  );
}
