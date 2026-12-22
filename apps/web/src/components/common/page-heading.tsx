import type { ReactNode } from 'react';

interface Props {
  title: string;
  intro?: string;
  /** Đứng trên tiêu đề: đường quay về danh sách. */
  back?: ReactNode;
}

/** Đầu trang của khu tài khoản, cùng kiểu chữ với trang chủ và trang đăng nhập. */
export function PageHeading({ title, intro, back }: Props) {
  return (
    <div>
      {back}
      <h1 className="font-display text-city font-light text-balance">{title}</h1>
      {intro ? <p className="mt-3 max-w-[65ch] text-text-muted">{intro}</p> : null}
    </div>
  );
}
