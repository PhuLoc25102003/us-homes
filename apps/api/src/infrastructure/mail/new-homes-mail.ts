import { listedFeatures, type AppLocale, type SavedSearchFilters } from '@homes/shared';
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
  garage: (count: number) => string;
  stories: (count: number) => string;
  features: (count: number) => string;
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
    garage: (count) => `${count}+ garage spaces`,
    stories: (count) => (count === 1 ? 'Single story' : `Up to ${count} stories`),
    features: (count) => (count === 1 ? '1 chosen feature' : `${count} chosen features`),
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
    garage: (count) => `Garaje para ${count}+ autos`,
    stories: (count) => (count === 1 ? 'De una planta' : `Hasta ${count} plantas`),
    features: (count) =>
      count === 1 ? '1 característica elegida' : `${count} características elegidas`,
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
  zh: {
    subject: (count) => `适合你的 ${count} 套新房屋`,
    intro: '有新房屋符合你保存的搜索：',
    homes: (count) => `${count} 套新房屋`,
    anywhere: '不限地点',
    upTo: (price) => `最高 ${price}`,
    from: (price) => `${price} 起`,
    monthly: (price) => `每月最高 ${price}`,
    beds: (count) => `${count}+ 卧室`,
    baths: (count) => `${count}+ 浴室`,
    sqft: (size) => `${size}+ 平方英尺`,
    year: (year) => `${year} 年或以后建造`,
    hoa: (price) => `HOA 每月最高 ${price}`,
    noHoa: '无 HOA 费',
    garage: (count) => `${count}+ 个车库车位`,
    stories: (count) => (count === 1 ? '单层' : `最多 ${count} 层`),
    features: (count) => `${count} 项所选特点`,
    openHouse: '本周末开放参观',
    types: {
      single_family: '独栋房屋',
      condo: '公寓（Condo）',
      townhouse: '联排别墅',
      multi_family: '多户住宅',
      land: '土地',
      manufactured: '预制房屋',
    },
    reason: '你收到此邮件，是因为你为已保存的搜索开启了邮件。',
  },
  tl: {
    subject: (count) => `${count} bagong bahay para sa iyo`,
    intro: 'May mga bagong bahay na tugma sa mga naka-save mong paghahanap:',
    homes: (count) => `${count} bagong bahay`,
    anywhere: 'Kahit saan',
    upTo: (price) => `Hanggang ${price}`,
    from: (price) => `Mula ${price}`,
    monthly: (price) => `Hanggang ${price}/buwan`,
    beds: (count) => `${count}+ kuwarto`,
    baths: (count) => `${count}+ banyo`,
    sqft: (size) => `${size}+ sqft`,
    year: (year) => `Itinayo noong ${year} o mas bago`,
    hoa: (price) => `HOA hanggang ${price}/buwan`,
    noHoa: 'Walang HOA fee',
    garage: (count) => `Garahe para sa ${count}+ sasakyan`,
    stories: (count) => (count === 1 ? 'Isang palapag' : `Hanggang ${count} palapag`),
    features: (count) => `${count} napiling katangian`,
    openHouse: 'Open house ngayong weekend',
    types: {
      single_family: 'Bahay',
      condo: 'Condo',
      townhouse: 'Townhouse',
      multi_family: 'Pang-maraming pamilya',
      land: 'Lupa',
      manufactured: 'Manufactured',
    },
    reason:
      'Natanggap mo ang email na ito dahil in-on mo ito para sa isang naka-save na paghahanap.',
  },
  vi: {
    subject: (count) => `${count} căn nhà mới cho bạn`,
    intro: 'Có nhà mới khớp với tìm kiếm đã lưu của bạn:',
    homes: (count) => `${count} căn nhà mới`,
    anywhere: 'Mọi nơi',
    upTo: (price) => `Tối đa ${price}`,
    from: (price) => `Từ ${price}`,
    monthly: (price) => `Tối đa ${price}/tháng`,
    beds: (count) => `${count}+ phòng ngủ`,
    baths: (count) => `${count}+ phòng tắm`,
    sqft: (size) => `${size}+ sqft`,
    year: (year) => `Xây từ ${year} trở đi`,
    hoa: (price) => `HOA tối đa ${price}/tháng`,
    noHoa: 'Không có phí HOA',
    garage: (count) => `Garage từ ${count} xe`,
    stories: (count) => (count === 1 ? 'Một tầng' : `Tối đa ${count} tầng`),
    features: (count) => `${count} đặc điểm đã chọn`,
    openHouse: 'Mở cửa xem nhà cuối tuần này',
    types: {
      single_family: 'Nhà riêng',
      condo: 'Căn hộ condo',
      townhouse: 'Nhà liền kề',
      multi_family: 'Nhà nhiều hộ',
      land: 'Đất',
      manufactured: 'Nhà tiền chế',
    },
    reason: 'Bạn nhận email này vì đã bật email cho một tìm kiếm đã lưu.',
  },
  ar: {
    subject: (count) => (count === 1 ? 'منزل جديد لك' : `منازل جديدة لك: ${count}`),
    intro: 'منازل جديدة تطابق عمليات البحث المحفوظة:',
    homes: (count) => (count === 1 ? 'منزل جديد واحد' : `منازل جديدة: ${count}`),
    anywhere: 'أي مكان',
    upTo: (price) => `حتى ${price}`,
    from: (price) => `من ${price}`,
    monthly: (price) => `حتى ${price} شهرياً`,
    beds: (count) => `غرف النوم: ${count}+`,
    baths: (count) => `الحمّامات: ${count}+`,
    sqft: (size) => `${size}+ قدم مربعة`,
    year: (year) => `بُني عام ${year} أو بعده`,
    hoa: (price) => `HOA حتى ${price} شهرياً`,
    noHoa: 'بلا رسوم HOA',
    garage: (count) => `مرآب يتسع لـ ${count}+ سيارة`,
    stories: (count) => (count === 1 ? 'طابق واحد' : `عدد الطوابق حتى ${count}`),
    features: (count) => `المزايا المختارة: ${count}`,
    openHouse: 'زيارة مفتوحة في عطلة نهاية هذا الأسبوع',
    types: {
      single_family: 'منزل مستقل',
      condo: 'شقة تمليك',
      townhouse: 'تاون هاوس',
      multi_family: 'متعدد العائلات',
      land: 'أرض',
      manufactured: 'منزل جاهز',
    },
    reason: 'تصلك هذه الرسالة لأنك فعّلتها لعملية بحث محفوظة.',
  },
  fr: {
    subject: (count) =>
      count === 1 ? '1 nouvelle maison pour vous' : `${count} nouvelles maisons pour vous`,
    intro: 'De nouvelles maisons correspondent à vos recherches enregistrées :',
    homes: (count) => (count === 1 ? '1 nouvelle maison' : `${count} nouvelles maisons`),
    anywhere: 'Partout',
    upTo: (price) => `Jusqu’à ${price}`,
    from: (price) => `À partir de ${price}`,
    monthly: (price) => `Jusqu’à ${price}/mois`,
    beds: (count) => `${count} ch. ou plus`,
    baths: (count) => `${count} sdb ou plus`,
    sqft: (size) => `${size} pi² ou plus`,
    year: (year) => `Construite en ${year} ou après`,
    hoa: (price) => `HOA jusqu’à ${price}/mois`,
    noHoa: 'Sans charges HOA',
    garage: (count) => `Garage pour ${count}+ voitures`,
    stories: (count) => (count === 1 ? 'De plain-pied' : `Jusqu’à ${count} étages`),
    features: (count) => (count === 1 ? '1 critère choisi' : `${count} critères choisis`),
    openHouse: 'Visite libre ce week-end',
    types: {
      single_family: 'Maison individuelle',
      condo: 'Appartement',
      townhouse: 'Maison de ville',
      multi_family: 'Immeuble de rapport',
      land: 'Terrain',
      manufactured: 'Maison préfabriquée',
    },
    reason: 'Vous recevez cet e-mail car vous l’avez activé pour une recherche enregistrée.',
  },
  ko: {
    subject: (count) => `새로 나온 집 ${count}채`,
    intro: '저장한 검색에 맞는 새 집이 있습니다:',
    homes: (count) => `새 집 ${count}채`,
    anywhere: '모든 지역',
    upTo: (price) => `최대 ${price}`,
    from: (price) => `${price}부터`,
    monthly: (price) => `월 최대 ${price}`,
    beds: (count) => `침실 ${count}개 이상`,
    baths: (count) => `욕실 ${count}개 이상`,
    sqft: (size) => `${size} sqft 이상`,
    year: (year) => `${year}년 이후 건축`,
    hoa: (price) => `HOA 월 최대 ${price}`,
    noHoa: 'HOA 관리비 없음',
    garage: (count) => `차고 ${count}대 이상`,
    stories: (count) => (count === 1 ? '단층' : `최대 ${count}층`),
    features: (count) => `선택한 특징 ${count}개`,
    openHouse: '이번 주말 오픈하우스',
    types: {
      single_family: '단독주택',
      condo: '콘도',
      townhouse: '타운하우스',
      multi_family: '다세대 주택',
      land: '토지',
      manufactured: '조립식 주택',
    },
    reason: '저장한 검색의 이메일 알림을 켜서 보내 드리는 이메일입니다.',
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
  const { maxMonthly, minGarage, maxStories, features } = filters;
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
    minGarage ? words.garage(minGarage) : null,
    maxStories ? words.stories(maxStories) : null,
    features ? words.features(listedFeatures(features).length) : null,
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
