import { areaPath } from '@homes/shared';
import { ViewTransition, type ReactNode } from 'react';

/** Bấm một thành phố thì ảnh của nó lớn dần thành ảnh đầu trang thành phố. Mỗi trang một ảnh cho mỗi nơi. */
export function AreaPhotoTransition({
  area: { state, city },
  isShown = true,
  children,
}: {
  area: { state: string; city: string };
  /** Ảnh đang bị ảnh khác che thì không bay. */
  isShown?: boolean;
  children: ReactNode;
}) {
  // `/tx/austin` thành `-tx-austin`: tên chuyển cảnh không nhận dấu gạch chéo.
  const name = `area-photo${areaPath(state, city).replaceAll('/', '-')}`;
  return (
    <ViewTransition name={name} share={isShown ? 'home-photo' : 'none'} default="none">
      {children}
    </ViewTransition>
  );
}
