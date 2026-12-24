'use client';

import type { ListingCard } from '@homes/shared';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/utils';

/** Phòng ngủ, phòng tắm, diện tích: điều khách nhìn ngay sau giá, nên chữ đậm và ngăn nhau rõ. */
export function HomeSpecs({
  home: { beds, baths, sqft },
}: {
  home: Pick<ListingCard, 'beds' | 'baths' | 'sqft'>;
}) {
  const { t } = useTranslation();
  return (
    // Vạch ngăn đầu mỗi dòng nằm ngoài khung và bị cắt, nên xuống dòng cũng không thừa vạch.
    <div className="overflow-hidden">
      <ul className="-ms-[11px] flex flex-wrap gap-y-0.5 font-semibold *:border-s *:border-border-strong *:px-2.5">
        <li>{t('listing.beds', { count: beds })}</li>
        <li>{t('listing.baths', { count: baths })}</li>
        {sqft ? <li>{t('listing.sqft', { value: formatNumber(sqft) })}</li> : null}
      </ul>
    </div>
  );
}
