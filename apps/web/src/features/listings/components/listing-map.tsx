'use client';

import type { ListingCard } from '@homes/shared';
import dynamic from 'next/dynamic';
import { useTranslation } from 'react-i18next';
import { Skeleton } from '@/components/ui/skeleton';

function MapSkeleton() {
  const { t } = useTranslation();
  return (
    <div role="status" aria-label={t('states.loading')} className="size-full">
      <Skeleton className="size-full rounded-none" />
    </div>
  );
}

/** MapLibre nặng và chỉ chạy ở trình duyệt, nên tải riêng, không vào bundle ban đầu. */
const ListingMapInner = dynamic(() => import('./listing-map-inner'), {
  ssr: false,
  loading: MapSkeleton,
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
