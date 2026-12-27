import type { ReactNode } from 'react';

interface Props {
  title: string;
  intro?: string;
  /** Đứng trên tiêu đề: đường quay về danh sách. */
  back?: ReactNode;
  /** Tab và nút của cả trang. Màn rộng: tab ngay cạnh tiêu đề, nút ở cuối hàng. Màn hẹp xuống dưới. */
  children?: ReactNode;
}

/** Đầu trang của khu tài khoản, cùng kiểu chữ với trang chủ và trang đăng nhập. Khu làm việc của nhân viên dùng cỡ nhỏ hơn. */
export function PageHeading({ title, intro, back, children }: Props) {
  return (
    <div>
      {back}
      <div className="flex min-h-11 flex-wrap items-center gap-x-8 gap-y-4 max-sm:[&>nav]:flex-1 sm:*:last:not-first:not-[nav]:ms-auto">
        <h1 className="font-display text-city font-light text-balance at-work:text-work">
          {title}
        </h1>
        {children}
      </div>
      {intro ? (
        <p className="mt-3 max-w-[65ch] text-text-muted at-work:mt-1 at-work:text-small">{intro}</p>
      ) : null}
    </div>
  );
}
