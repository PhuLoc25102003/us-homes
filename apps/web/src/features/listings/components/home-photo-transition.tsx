import { ViewTransition, type ReactNode } from 'react';

/**
 * Nối ảnh của cùng một nhà giữa hai trang: bấm card thì ảnh lớn dần thành ảnh đầu trang chi tiết.
 * Mỗi trang chỉ được bọc một ảnh cho mỗi nhà.
 */
export function HomePhotoTransition({ id, children }: { id: string; children: ReactNode }) {
  return (
    <ViewTransition name={`home-photo-${id}`} share="home-photo" default="none">
      {children}
    </ViewTransition>
  );
}
