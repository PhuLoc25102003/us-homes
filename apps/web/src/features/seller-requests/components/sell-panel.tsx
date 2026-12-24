import Image from 'next/image';
import type { ReactNode } from 'react';
import type { Translate } from '@/lib/i18n/server';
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

/** Form hỏi giá trên một mảng màu, cạnh ô cửa vòm đứng sát mép dưới, nhìn vào phòng khách có nắng. */
export function SellPanel({ titleAs: Title, t, children }: Props) {
  return (
    <div className="grid gap-10 rounded-2xl bg-primary-soft px-5 pt-10 sm:px-10 lg:grid-cols-[1fr_minmax(0,34rem)] lg:gap-16 lg:px-16 lg:pt-16">
      <div className="lg:max-w-[33rem] lg:pb-16">
        <Title id="sell-title" className="font-display text-section font-light text-balance">
          {t('sell.title')}
        </Title>
        <p className="mt-6 mb-8 max-w-[45ch] text-text-muted">{t('sell.intro')}</p>
        <SellerRequestForm>{children}</SellerRequestForm>
      </div>
      <div className="group/photo relative aspect-[4/5] overflow-hidden rounded-t-full bg-surface-muted lg:aspect-auto">
        <Image
          src={PHOTO}
          alt=""
          fill
          sizes="(min-width: 1024px) 34rem, 100vw"
          className="object-cover transition-transform duration-700 group-hover/photo:scale-[1.03]"
        />
      </div>
    </div>
  );
}
