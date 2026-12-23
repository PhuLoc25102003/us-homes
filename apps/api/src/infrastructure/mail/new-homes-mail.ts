import type { AppLocale, SavedSearchFilters } from '@homes/shared';
import { digestMail, type DigestFooter } from './digest-mail';
import type { Mail } from './mail.service';
import { usd } from './usd';

type PropertyType = NonNullable<SavedSearchFilters['type']>;

interface Words {
  subject: (count: number) => string;
  intro: string;
  homes: (count: number) => string;
  anywhere: string;
  upTo: (price: string) => string;
  from: (price: string) => string;
  monthly: (price: string) => string;
  beds: (count: number) => string;
  baths: (count: number) => string;
  sqft: (size: string) => string;
  year: (year: number) => string;
  hoa: (price: string) => string;
  noHoa: string;
  openHouse: string;
  types: Record<PropertyType, string>;
  reason: string;
}

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (count) => (count === 1 ? '1 new home for you' : `${count} new homes for you`),
    intro: 'New homes match your saved searches:',
    homes: (count) => (count === 1 ? '1 new home' : `${count} new homes`),
    anywhere: 'Anywhere',
    upTo: (price) => `Up to ${price}`,
    from: (price) => `From ${price}`,
    monthly: (price) => `Up to ${price}/mo`,
    beds: (count) => `${count}+ beds`,
    baths: (count) => `${count}+ baths`,
    sqft: (size) => `${size}+ sqft`,
    year: (year) => `Built ${year} or later`,
    hoa: (price) => `HOA up to ${price}/mo`,
    noHoa: 'No HOA fee',
    openHouse: 'Open house this weekend',
    types: {
      single_family: 'House',
      condo: 'Condo',
      townhouse: 'Townhouse',
      multi_family: 'Multi-family',
      land: 'Land',
      manufactured: 'Manufactured',
    },
    reason: 'You get this email because you turned it on for a saved search.',
  },
  es: {
    subject: (count) => (count === 1 ? '1 casa nueva para ti' : `${count} casas nuevas para ti`),
    intro: 'Hay casas nuevas para tus búsquedas guardadas:',
    homes: (count) => (count === 1 ? '1 casa nueva' : `${count} casas nuevas`),
    anywhere: 'Cualquier lugar',
    upTo: (price) => `Hasta ${price}`,
    from: (price) => `Desde ${price}`,
    monthly: (price) => `Hasta ${price}/mes`,
    beds: (count) => `${count}+ habitaciones`,
    baths: (count) => `${count}+ baños`,
    sqft: (size) => `${size}+ pies²`,
    year: (year) => `Construida en ${year} o después`,
    hoa: (price) => `HOA hasta ${price}/mes`,
    noHoa: 'Sin cuota de HOA',
    openHouse: 'Casa abierta este fin de semana',
    types: {
      single_family: 'Casa',
      condo: 'Condominio',
      townhouse: 'Casa adosada',
      multi_family: 'Multifamiliar',
      land: 'Terreno',
      manufactured: 'Prefabricada',
    },
    reason: 'Recibes este correo porque lo activaste en una búsqueda guardada.',
  },
};

function describePrice({ minPrice, maxPrice }: SavedSearchFilters, words: Words): string | null {
  if (minPrice !== undefined && maxPrice !== undefined) {
    return `${usd.format(minPrice)} – ${usd.format(maxPrice)}`;
  }
  if (maxPrice !== undefined) return words.upTo(usd.format(maxPrice));
  return minPrice === undefined ? null : words.from(usd.format(minPrice));
}

/** "Austin, TX · Up to $750,000 · 2+ beds". */
function describeSearch(filters: SavedSearchFilters, words: Words): string {
  const { city, state, zip, beds, baths, type, minSqft, minYear, maxHoa, keyword, openHouse } =
    filters;
  const { maxMonthly } = filters;
  return [
    zip ?? ([city, state].filter(Boolean).join(', ') || words.anywhere),
    describePrice(filters, words),
    maxMonthly ? words.monthly(usd.format(maxMonthly)) : null,
    beds ? words.beds(beds) : null,
    baths ? words.baths(baths) : null,
    type ? words.types[type] : null,
    minSqft ? words.sqft(minSqft.toLocaleString('en-US')) : null,
    minYear ? words.year(minYear) : null,
    maxHoa === undefined ? null : maxHoa ? words.hoa(usd.format(maxHoa)) : words.noHoa,
    keyword ? `“${keyword}”` : null,
    openHouse ? words.openHouse : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export interface NewHomes {
  filters: SavedSearchFilters;
  count: number;
  url: string;
}

/** Chỉ nêu số nhà và link: hiện chi tiết nhà của MLS trong email phải theo quy định của từng nơi. */
export function newHomesMail({
  to,
  locale,
  searches,
  footer,
}: {
  to: string;
  locale: AppLocale;
  searches: NewHomes[];
  footer: DigestFooter;
}): Mail {
  const words = WORDS[locale];
  return digestMail({
    to,
    locale,
    // Một nhà có thể khớp nhiều tìm kiếm, nên lấy số lớn nhất thay vì cộng lại.
    subject: words.subject(Math.max(...searches.map(({ count }) => count))),
    intro: words.intro,
    rows: searches.map(({ filters, count, url }) => ({
      name: describeSearch(filters, words),
      detail: words.homes(count),
      url,
    })),
    reason: words.reason,
    footer,
  });
}
