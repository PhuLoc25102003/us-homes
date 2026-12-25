'use client';

import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { useCountView, useRecentHomes } from '../hooks';
import { seenHomes } from '../local-homes';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';

/** Đặt ở trang nhà để nhớ là khách đã xem căn này, và cộng một lượt xem cho chủ nhà. */
export function RememberHome({ id }: { id: string }) {
  useEffect(() => seenHomes.add(id), [id]);
  useCountView(id);
  return null;
}

/** Vài nhà khách vừa xem, với giá mới nhất. Chưa xem căn nào thì không hiện gì. */
export function RecentHomes() {
  const { t } = useTranslation();
  const homes = useRecentHomes();
  if (homes.length === 0) return null;
  return (
    <section aria-labelledby="recent-homes" className="gutter">
      <div className="mb-6 flex flex-wrap items-end lg:mb-8 justify-between gap-x-8 gap-y-2">
        <h2 id="recent-homes" className="font-display text-city font-light text-balance">
          {t('recent.title')}
        </h2>
        <Button variant="ghost" className="-mx-4" onClick={seenHomes.clear}>
          {t('recent.clear')}
        </Button>
      </div>
      <ListingGrid>
        {homes.map((home) => (
          <li key={home.id}>
            {/* Nhà vừa xem có thể cũng là nhà mới nhất ngay bên dưới. */}
            <ListingCard listing={home} growsIntoPage={false} />
          </li>
        ))}
      </ListingGrid>
    </section>
  );
}
