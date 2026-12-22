'use client';

import type { ListingCard } from '@homes/shared';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';

/** MapLibre nặng và chỉ chạy ở trình duyệt, nên tải riêng, không vào bundle ban đầu. */
const ListingMapInner = dynamic(() => import('./listing-map-inner'), {
  ssr: false,
  loading: () => <Skeleton className="h-full min-h-72 w-full" />,
});

export function ListingMap({ listings }: { listings: ListingCard[] }) {
  const { t } = useTranslation();
  return (
    <div
      role="region"
      aria-label={t('map.label')}
      className="h-[70dvh] min-h-80 overflow-hidden rounded-lg border border-border"
    >
      <ListingMapInner listings={listings} />
    </div>
  );
}
