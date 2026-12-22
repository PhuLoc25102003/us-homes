/** Khung chung của các trang đăng nhập: mảng màu với chữ rất lớn một bên, form một bên. */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div
      data-full-bleed="below-header"
      className="grid lg:min-h-[calc(100dvh-4.75rem)] lg:grid-cols-[minmax(0,11fr)_minmax(0,9fr)]"
    >
      {children}
    </div>
  );
}
