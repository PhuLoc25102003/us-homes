'use client';

import type { ListingCard } from '@homes/shared';
import { MapPin } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { SHEET } from '@/components/common/frame';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ListingMap } from './listing-map';

/** Tải sớm hơn một chút so với lúc cuộn tới. */
const NEAR = '300px';

const hasWebGl = () => document.createElement('canvas').getContext('webgl2') !== null;

/** Vị trí căn nhà. Bản đồ nặng nên chỉ tải khi cuộn tới; máy không vẽ được bản đồ vẫn có chỉ đường. */
export function HomeLocation({ listing, address }: { listing: ListingCard; address: string }) {
  const { t } = useTranslation();
  const [map, setMap] = useState<'waiting' | 'shown' | 'unsupported'>('waiting');

  const watch = (element: HTMLElement | null) => {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        observer.disconnect();
        setMap(hasWebGl() ? 'shown' : 'unsupported');
      },
      { rootMargin: NEAR },
    );
    observer.observe(element);
    return () => observer.disconnect();
  };

  const directions = `https://www.google.com/maps/dir/?${new URLSearchParams({ api: '1', destination: address }).toString()}`;
  return (
    <section
      ref={watch}
      aria-labelledby="location-title"
      className={cn(SHEET, 'flex flex-col gap-3')}
    >
      <h2 id="location-title" className="font-display text-h1 font-light text-balance">
        {t('location.title')}
      </h2>
      <p>{address}</p>
      {map === 'unsupported' ? null : (
        <div className="h-96 rounded-xl bg-surface-muted">
          {map === 'shown' ? (
            <ListingMap listings={[listing]} bbox={null} className="h-96 rounded-xl border-0" />
          ) : null}
        </div>
      )}
      <Button asChild variant="secondary" className="self-start">
        <a href={directions} target="_blank" rel="noopener noreferrer">
          <MapPin aria-hidden className="size-5" />
          {t('location.directions')}
          <span className="sr-only">{t('location.newTab')}</span>
        </a>
      </Button>
    </section>
  );
}
