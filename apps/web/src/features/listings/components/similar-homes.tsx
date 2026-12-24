import type { ListingCard as Home } from '@homes/shared';
import { AppLink } from '@/components/common/app-link';
import { ListingCard } from './listing-card';
import { ListingGrid } from './listing-grid';

interface Props {
  homes: Home[];
  title: string;
  areaHref: string;
  areaLabel: string;
}

/** Không có nhà nào thì ẩn cả phần. */
export function SimilarHomes({ homes, title, areaHref, areaLabel }: Props) {
  if (homes.length === 0) return null;
  return (
    <section aria-labelledby="similar-title" className="mt-6 border-t border-border pt-8">
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-8">
        <h2 id="similar-title" className="font-display text-h1 font-light text-balance">
          {title}
        </h2>
        <AppLink href={areaHref} className="inline-flex min-h-11 items-center underline">
          {areaLabel}
        </AppLink>
      </div>
      <ListingGrid>
        {homes.map((home) => (
          <li key={home.id}>
            <ListingCard listing={home} />
          </li>
        ))}
      </ListingGrid>
    </section>
  );
}
