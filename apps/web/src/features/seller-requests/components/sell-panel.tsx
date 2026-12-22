import Image from 'next/image';
import type { Translate } from '@/lib/i18n/server';
import { SellerRequestForm } from './seller-request-form';

/** Ảnh mẫu, thay bằng ảnh thật của khách trước khi lên production. */
const PHOTO =
  'https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1520&h=1520&q=75';

/** Form hỏi giá bên trái, phòng khách có nắng trong hình mặt trời bên phải. */
export function SellPanel({ titleAs: Title, t }: { titleAs: 'h1' | 'h2'; t: Translate }) {
  return (
    <div className="grid items-center gap-12 lg:grid-cols-[29rem_1fr] lg:gap-24">
      <div>
        <Title id="sell-title" className="font-display text-section font-light text-balance">
          {t('sell.title')}
        </Title>
        <p className="mt-6 mb-8 max-w-[45ch] text-text-muted">{t('sell.intro')}</p>
        <SellerRequestForm />
      </div>
      <div className="group/photo relative mx-auto aspect-square w-full max-w-[47.5rem] overflow-hidden rounded-full bg-surface-muted">
        <Image
          src={PHOTO}
          alt=""
          fill
          sizes="(min-width: 1024px) 55vw, 100vw"
          className="object-cover transition-transform duration-700 group-hover/photo:scale-[1.03]"
        />
      </div>
    </div>
  );
}
