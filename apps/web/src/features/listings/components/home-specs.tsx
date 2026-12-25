'use client';

import type { ListingCard } from '@homes/shared';
import { Bath, BedDouble, Scaling } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatNumber } from '@/lib/utils';

const ICON = 'size-4.5 text-primary';

/** Phòng ngủ, phòng tắm, diện tích: chữ đậm, mỗi số có hình riêng để lướt qua là thấy. */
export function HomeSpecs({
  home: { beds, baths, sqft },
}: {
  home: Pick<ListingCard, 'beds' | 'baths' | 'sqft'>;
}) {
  const { t } = useTranslation();
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 font-semibold *:inline-flex *:items-center *:gap-1.5">
      <li>
        <BedDouble aria-hidden className={ICON} />
        {t('listing.beds', { count: beds })}
      </li>
      <li>
        <Bath aria-hidden className={ICON} />
        {t('listing.baths', { count: baths })}
      </li>
      {sqft ? (
        <li>
          <Scaling aria-hidden className={ICON} />
          {t('listing.sqft', { value: formatNumber(sqft) })}
        </li>
      ) : null}
    </ul>
  );
}
