import { AllTexts } from '@/lib/i18n/all-texts';
import { requireLocale } from '@/lib/i18n/params';

/** Khung chung của các trang đăng nhập: một cột hẹp ở giữa, không có gì khác để phân tâm. */
export default async function AuthLayout({ children, params }: LayoutProps<'/[locale]'>) {
  const locale = await requireLocale(params);
  return (
    <div
      data-slim-footer
      className="mx-auto flex min-h-[60vh] w-full max-w-sm flex-col pt-8 pb-12 lg:pt-20"
    >
      <AllTexts locale={locale}>{children}</AllTexts>
    </div>
  );
}
