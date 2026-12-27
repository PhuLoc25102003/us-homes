'use client';

import { useState } from 'react';

/**
 * Ảnh to nhất đã tải xong của căn nhà hay nơi này, ở trang khách sắp rời đi. Khung ảnh mang `data-home-photo`
 * (`photo-return.ts`) hoặc `data-area-photo`.
 */
function loadedPhoto(mark: string, id: string) {
  if (typeof document === 'undefined') return null;
  const [best] = [...document.querySelectorAll<HTMLElement>(`[data-${mark}-photo="${id}"]`)]
    .flatMap((frame) => frame.querySelector('img') ?? [])
    .filter((image) => image.complete && image.naturalWidth > 0)
    .sort((a, b) => b.naturalWidth - a.naturalWidth);
  return best?.currentSrc ?? null;
}

/**
 * Lót dưới ảnh đầu trang bằng chính ảnh nhỏ khách vừa bấm, đã có sẵn trong máy. Ảnh lớn chưa tải xong thì ảnh
 * đang bay vẫn có hình, không tối đen giữa chừng. Mở thẳng trang bằng link thì không có gì để lót.
 */
export function PhotoUnderlay({
  of: mark,
  id,
  position,
}: {
  of: 'home' | 'area';
  id: string;
  /** Cùng chỗ cắt với ảnh lớn. */
  position?: string;
}) {
  // Đọc lúc vẽ lần đầu: khi đó trang cũ vẫn còn trên màn hình.
  const [src] = useState(() => loadedPhoto(mark, id));
  if (!src) return null;
  return (
    <span
      aria-hidden
      className="absolute inset-0 bg-cover bg-center"
      style={{ backgroundImage: `url("${src}")`, backgroundPosition: position }}
    />
  );
}
