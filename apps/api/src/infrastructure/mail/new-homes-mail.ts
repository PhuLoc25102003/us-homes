import type { AppLocale, SavedSearchFilters } from '@homes/shared';
import { escapeHtml } from './account-mails';
import type { Mail } from './mail.service';

type PropertyType = NonNullable<SavedSearchFilters['type']>;

interface Words {
  subject: (count: number) => string;
  intro: string;
  homes: (count: number) => string;
  anywhere: string;
  upTo: (price: string) => string;
  from: (price: string) => string;
  beds: (count: number) => string;
  baths: (count: number) => string;
  types: Record<PropertyType, string>;
  reason: string;
  unsubscribe: string;
}

const WORDS: Record<AppLocale, Words> = {
  en: {
    subject: (count) => (count === 1 ? '1 new home for you' : `${count} new homes for you`),
    intro: 'New homes match your saved searches:',
    homes: (count) => (count === 1 ? '1 new home' : `${count} new homes`),
    anywhere: 'Anywhere',
    upTo: (price) => `Up to ${price}`,
    from: (price) => `From ${price}`,
    beds: (count) => `${count}+ beds`,
    baths: (count) => `${count}+ baths`,
    types: {
      single_family: 'House',
      condo: 'Condo',
      townhouse: 'Townhouse',
      multi_family: 'Multi-family',
      land: 'Land',
      manufactured: 'Manufactured',
    },
    reason: 'You get this email because you turned it on for a saved search.',
    unsubscribe: 'Stop these emails',
  },
  es: {
    subject: (count) => (count === 1 ? '1 casa nueva para ti' : `${count} casas nuevas para ti`),
    intro: 'Hay casas nuevas para tus búsquedas guardadas:',
    homes: (count) => (count === 1 ? '1 casa nueva' : `${count} casas nuevas`),
    anywhere: 'Cualquier lugar',
    upTo: (price) => `Hasta ${price}`,
    from: (price) => `Desde ${price}`,
    beds: (count) => `${count}+ habitaciones`,
    baths: (count) => `${count}+ baños`,
    types: {
      single_family: 'Casa',
      condo: 'Condominio',
      townhouse: 'Casa adosada',
      multi_family: 'Multifamiliar',
      land: 'Terreno',
      manufactured: 'Prefabricada',
    },
    reason: 'Recibes este correo porque lo activaste en una búsqueda guardada.',
    unsubscribe: 'Dejar de recibir estos correos',
  },
};

const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  maximumFractionDigits: 0,
});

function describePrice({ minPrice, maxPrice }: SavedSearchFilters, words: Words): string | null {
  if (minPrice !== undefined && maxPrice !== undefined) {
    return `${usd.format(minPrice)} – ${usd.format(maxPrice)}`;
  }
  if (maxPrice !== undefined) return words.upTo(usd.format(maxPrice));
  return minPrice === undefined ? null : words.from(usd.format(minPrice));
}

/** "Austin, TX · Up to $750,000 · 2+ beds". */
function describeSearch(filters: SavedSearchFilters, words: Words): string {
  const { city, state, zip, beds, baths, type } = filters;
  return [
    zip ?? ([city, state].filter(Boolean).join(', ') || words.anywhere),
    describePrice(filters, words),
    beds ? words.beds(beds) : null,
    baths ? words.baths(baths) : null,
    type ? words.types[type] : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export interface NewHomes {
  filters: SavedSearchFilters;
  count: number;
  url: string;
}

/**
 * Chỉ nêu số nhà và link: hiện chi tiết nhà của MLS trong email phải theo quy định riêng của từng
 * nơi. CAN-SPAM buộc có địa chỉ bưu điện và cách huỷ nhận.
 */
export function newHomesMail({
  to,
  locale,
  searches,
  postalAddress,
  unsubscribePageUrl,
  unsubscribeUrl,
}: {
  to: string;
  locale: AppLocale;
  searches: NewHomes[];
  postalAddress: string;
  unsubscribePageUrl: string;
  unsubscribeUrl: string;
}): Mail {
  const words = WORDS[locale];
  const rows = searches.map(({ filters, count, url }) => ({
    name: describeSearch(filters, words),
    homes: words.homes(count),
    url,
  }));
  const items = rows.map(
    ({ name, homes, url }) =>
      `<li><a href="${escapeHtml(url)}">${escapeHtml(name)}</a>: ${homes}</li>`,
  );
  return {
    to,
    // Một nhà có thể khớp nhiều tìm kiếm, nên lấy số lớn nhất thay vì cộng lại.
    subject: words.subject(Math.max(...searches.map(({ count }) => count))),
    text: [
      words.intro,
      rows.map(({ name, homes, url }) => `- ${name}: ${homes}\n  ${url}`).join('\n'),
      words.reason,
      `${words.unsubscribe}: ${unsubscribePageUrl}`,
      `${postalAddress}\n`,
    ].join('\n\n'),
    html: `<!doctype html><html lang="${locale}"><body style="font-family:sans-serif;line-height:1.5"><p>${words.intro}</p><ul>${items.join('')}</ul><p>${words.reason} <a href="${escapeHtml(unsubscribePageUrl)}">${words.unsubscribe}</a></p><p>${escapeHtml(postalAddress)}</p></body></html>`,
    unsubscribeUrl,
  };
}
