import { HouseLights } from '@/features/auth/components/house-lights';

/**
 * Khung chung của đăng nhập và đăng ký: form canh theo logo, ảnh chạm mép màn hình. `--dusk` tăng
 * khi điền xong email và mật khẩu, `HouseLights` đọc biến này để chuyển từ ngày sang đêm.
 */
export default function AuthLayout({ children }: LayoutProps<'/[locale]'>) {
  return (
    <div
      data-full-bleed="below-header"
      className="relative flex flex-col [--dusk:calc(var(--email,0)+var(--password,0))] has-[[name=email]:not(:placeholder-shown)]:[--email:0.5] has-[[name=password]:not(:placeholder-shown)]:[--password:0.5] lg:min-h-[calc(100dvh-5.75rem)] lg:flex-row lg:items-center"
    >
      <HouseLights />
      <div className="gutter w-full py-8 lg:py-12">
        <div className="mx-auto w-full max-w-md lg:mx-0 lg:max-w-[26rem]">{children}</div>
      </div>
    </div>
  );
}
