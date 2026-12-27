import type { ListingDetail } from '@homes/shared';
import { Button } from '@/components/ui/button';
import type { Translate } from '@/lib/i18n/server';
import { formatNumber, formatUsd } from '@/lib/utils';
import { HomeTransition } from './home-transition';
import { PriceCut } from './price-cut';
import { StageFact } from './stage';

const SHOWN = 4;

/** Các con số khách hỏi đầu tiên, số nào thiếu thì con số sau lên thay. */
function numbersOf(listing: ListingDetail, t: Translate) {
  const { type, beds, baths, sqft, lotSqft, yearBuilt, stories, garageSpaces } = listing;
  const isLand = type === 'land';
  const numbers: [string, number | string | null][] = [
    [t('compare.beds'), isLand ? null : beds],
    [t('compare.baths'), isLand ? null : baths],
    [t('manage.fields.sqft'), sqft ? formatNumber(sqft) : null],
    // Năm không có dấu phẩy ngăn hàng nghìn.
    [t('facts.yearBuilt'), yearBuilt],
    [t('manage.fields.lotSqft'), lotSqft ? formatNumber(lotSqft) : null],
    [t('facts.garage'), garageSpaces],
    [t('facts.stories'), stories],
  ];
  return numbers.filter(([, value]) => value !== null && value !== '').slice(0, SHOWN);
}

/** Thanh trắng đè mép ảnh đầu trang: giá, vài con số chính và lối tới form liên hệ. */
export function HomeNumbers({ listing, t }: { listing: ListingDetail; t: Translate }) {
  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:gap-8 xl:gap-10">
      <div>
        <HomeTransition part="price" id={listing.id}>
          <p className="w-fit text-price font-bold tracking-tight text-text">
            {formatUsd(listing.priceUsd)}
          </p>
        </HomeTransition>
        <PriceCut amount={listing.priceCutUsd} />
      </div>
      <dl className="grid grid-cols-2 gap-x-8 gap-y-4 sm:flex sm:justify-between lg:gap-x-6 xl:gap-x-10">
        {numbersOf(listing, t).map(([label, value]) => (
          <StageFact key={label} label={label}>
            {value}
          </StageFact>
        ))}
      </dl>
      {/* Màn hẹp đã có nút dính ở đáy. */}
      <Button asChild className="min-h-15 px-6 font-semibold max-lg:hidden">
        <a href="#contact">{t('contact.title')}</a>
      </Button>
    </div>
  );
}
