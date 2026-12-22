import { AuthEntry } from '@/features/auth/components/auth-entry';

/** Đăng nhập và đăng ký chung một khung, nên nút gạt và email đã gõ còn nguyên khi chuyển trang. */
export default function EntryLayout({ children }: LayoutProps<'/[locale]'>) {
  return <AuthEntry>{children}</AuthEntry>;
}
