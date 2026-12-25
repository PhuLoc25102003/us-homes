import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Translate } from '@/lib/i18n/server';
import { cn } from '@/lib/utils';
import { SellerRequestForm } from './seller-request-form';

/** Ảnh mẫu, thay bằng ảnh thật của khách trước khi lên production. */
const PHOTO =
  'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1520&h=1520&q=75';

interface Props {
  titleAs: 'h1' | 'h2';
  t: Translate;
  /** Lời mời đăng nhập, đứng ngay trên nút gửi. */
  children: ReactNode;
}

/** Ảnh phòng khách có nắng bên cạnh form hỏi giá. Dùng ở trang chủ và `/sell`. */
export function SellPanel({ titleAs: Title, t, children }: Props) {
  return (
    <div className="grid items-center gap-x-16 gap-y-10 lg:grid-cols-2 xl:gap-x-26">
      <div className="relative aspect-[4/3] self-stretch overflow-hidden rounded-2xl bg-surface-muted lg:aspect-auto lg:min-h-[36rem]">
        <Image
          src={PHOTO}
          alt=""
          fill
          sizes="(min-width: 1024px) 45vw, 100vw"
          // Ở `/sell` ảnh này đứng đầu trang; ở trang chủ thì nằm dưới, tải khi lướt tới.
          priority={Title === 'h1'}
          className="object-cover"
        />
      </div>
      <div className="max-w-[33rem]">
        <Title
          id="sell-title"
          className={cn(
            'font-display font-light text-balance',
            Title === 'h1' ? 'text-section' : 'text-city',
          )}
        >
          {t('sell.title')}
        </Title>
        <p className="mt-5 mb-8 max-w-[45ch] text-h3 text-text-muted">{t('sell.intro')}</p>
        <SellerRequestForm>{children}</SellerRequestForm>
      </div>
    </div>
  );
}
