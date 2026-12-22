import { HouseLights } from '@/features/auth/components/house-lights';

/**
 * Khung chung của đăng nhập và đăng ký: form canh theo logo, ảnh canh theo mép phải của header. `--dusk` tăng
 * khi điền xong email và mật khẩu, `HouseLights` đọc biến này để chuyển từ ngày sang đêm.
 */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div
      data-full-bleed="below-header"
      className="gutter grid gap-8 py-6 [--dusk:calc(var(--email,0)+var(--password,0))] has-[[name=email]:not(:placeholder-shown)]:[--email:0.5] has-[[name=password]:not(:placeholder-shown)]:[--password:0.5] lg:min-h-[calc(100dvh-4.75rem)] lg:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] lg:items-center lg:gap-16 xl:gap-24"
    >
      <div className="mx-auto w-full max-w-md max-lg:order-last lg:py-6">{children}</div>
      <HouseLights />
    </div>
  );
}
