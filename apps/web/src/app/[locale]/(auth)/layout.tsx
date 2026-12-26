/** Khung chung của các trang đăng nhập: một cột hẹp ở giữa, không có gì khác để phân tâm. */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div
      data-slim-footer
      className="mx-auto flex min-h-[60vh] w-full max-w-sm flex-col pt-8 pb-12 lg:pt-20"
    >
      {children}
    </div>
  );
}
