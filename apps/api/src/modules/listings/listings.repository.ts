import { Injectable } from '@nestjs/common';
import {
  FILTER_FIELDS,
  listedFeatures,
  MAX_INT,
  monthlyLimits,
  NOBODY,
  OWN_LISTING_SOURCES,
  QUIET_DAYS,
  TIME_ZONES,
} from '@homes/shared';
import type {
  Bbox,
  CreateListingInput,
  FilterName,
  HomeNeed,
  ListingArea,
  ListingFilters,
  ListingMapQuery,
  ListingRelaxQuery,
  ListingSearch,
  ListingStatus,
  ManagedListingQuery,
  ManagedSort,
  NearbyPlace,
  RelaxedFilter,
  RoughPoint,
  UpdateListingInput,
} from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { contains, wordsOf } from '../../common/base/text-search';
import { decodeCursor } from '../../common/base/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { placeLoose } from '../leads/place-lead.repository';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { weekendIn } from './open-house-times';
import { upcomingOpenHouses } from './open-houses.repository';

/** Giảm giá trong từng này ngày thì thẻ nhà có nhãn. */
const PRICE_CUT_DAYS = 14;
export const priceCutSince = () => new Date(Date.now() - PRICE_CUT_DAYS * 86_400_000);
/** Số ảnh gửi kèm mỗi thẻ. Ít thôi: bản đồ trả tới 200 căn một lần. */
export const CARD_PHOTOS = 5;
/** Số lần đổi giá hiện ở trang nhà. */
export const PRICE_HISTORY_LENGTH = 20;

/**
 * Card chỉ lấy đúng trường cần: không mô tả dài, chỉ vài ảnh đầu. `priceEvents` là lần đổi đầu tiên
 * trong 14 ngày qua, đủ để biết giá trước đó. Là hàm vì mốc 14 ngày tính theo lúc gọi.
 */
export const cardSelect = () =>
  ({
    id: true,
    status: true,
    type: true,
    priceUsd: true,
    beds: true,
    baths: true,
    sqft: true,
    addressLine: true,
    city: true,
    state: true,
    postalCode: true,
    latitude: true,
    longitude: true,
    hoaMonthlyUsd: true,
    propertyTaxYearlyUsd: true,
    listedAt: true,
    photos: { select: { url: true }, orderBy: { position: 'asc' }, take: CARD_PHOTOS },
    priceEvents: {
      where: { createdAt: { gt: priceCutSince() } },
      select: { priceUsd: true, previousPriceUsd: true },
      orderBy: { createdAt: 'asc' },
      take: 1,
    },
    openHouses: upcomingOpenHouses(1),
  }) satisfies Prisma.ListingSelect;

const managedSelect = () =>
  ({
    ...cardSelect(),
    agentId: true,
    brokerageId: true,
    source: true,
    deletedAt: true,
    agent: { select: { displayName: true } },
  }) satisfies Prisma.ListingSelect;

/** Số người lưu và số khách đã hỏi của một nhà. */
type Interest = Record<'saved' | 'leads', number>;
export type ManagedRow = Prisma.ListingGetPayload<{ select: ReturnType<typeof managedSelect> }> & {
  _count: Interest;
};

export type CardRow = Prisma.ListingGetPayload<{ select: ReturnType<typeof cardSelect> }>;

const detailSelect = () =>
  ({
    ...cardSelect(),
    description: true,
    lotSqft: true,
    yearBuilt: true,
    stories: true,
    garageSpaces: true,
    renovatedYear: true,
    roofYear: true,
    features: true,
    rooms: true,
    source: true,
    brokerageId: true,
    listingBrokerageName: true,
    updatedAt: true,
    sourceUpdatedAt: true,
    photos: {
      select: { url: true, alt: true, width: true, height: true },
      orderBy: { position: 'asc' },
    },
    // Lấy dư một dòng để biết dòng cuối có đổi trạng thái hay không.
    priceEvents: {
      select: { createdAt: true, priceUsd: true, previousPriceUsd: true, status: true },
      orderBy: { createdAt: 'desc' },
      take: PRICE_HISTORY_LENGTH + 1,
    },
    openHouses: upcomingOpenHouses(),
    agent: {
      select: {
        id: true,
        displayName: true,
        licenseNumber: true,
        brokerageId: true,
        role: true,
        deletedAt: true,
        lockedAt: true,
        agentProfile: { select: { photoUrl: true, isPublished: true } },
      },
    },
  }) satisfies Prisma.ListingSelect;

/** Các trường sửa được trong form, để so trước và sau khi sửa. */
const EDITABLE_SELECT = {
  priceUsd: true,
  status: true,
  type: true,
  beds: true,
  baths: true,
  sqft: true,
  lotSqft: true,
  yearBuilt: true,
  stories: true,
  garageSpaces: true,
  renovatedYear: true,
  roofYear: true,
  features: true,
  rooms: true,
  hoaMonthlyUsd: true,
  propertyTaxYearlyUsd: true,
  addressLine: true,
  city: true,
  state: true,
  postalCode: true,
  latitude: true,
  longitude: true,
  description: true,
} satisfies Record<keyof UpdateListingInput, true>;
export type EditableRow = Prisma.ListingGetPayload<{ select: typeof EDITABLE_SELECT }>;

export type DetailRow = Prisma.ListingGetPayload<{ select: ReturnType<typeof detailSelect> }>;

/** Nhà khách xem được và đang bán. */
export const ACTIVE = { status: 'active', deletedAt: null } satisfies Prisma.ListingWhereInput;
/** Nhà được nêu trong email. Nhiều MLS không cho gửi nhà của họ qua email. */
export const emailable = (allowsImported: boolean) =>
  (allowsImported
    ? {}
    : { source: { in: OWN_LISTING_SOURCES } }) satisfies Prisma.ListingWhereInput;
/** Nhà được Google lập chỉ mục. Đã bán hoặc gỡ vẫn có trang, nhưng trang đó đặt `noindex`. */
const INDEXED = {
  status: { in: ['active', 'pending'] },
  deletedAt: null,
} satisfies Prisma.ListingWhereInput;

/** Khách thấy số đã làm tròn, nên lẻ dưới nửa đô vẫn là vừa mức. */
const HALF_DOLLAR = 0.5;

/** Tiền trả mỗi tháng không quá mức khách chọn. Các cột `monthly…Usd` do database tự tính. */
function monthlyWhere(maxMonthly: number, downUsd?: number): Prisma.ListingWhereInput {
  const max = maxMonthly + HALF_DOLLAR;
  if (downUsd === undefined) return { monthlyDefaultDownUsd: { lt: max } };
  const { noPmiPriceUsd, withoutPmiUsd, withPmiUsd } = monthlyLimits(max, downUsd);
  // Lớn hơn mọi giá nhà, để không vượt giới hạn của cột `Int`.
  const noPmiPrice = Math.min(noPmiPriceUsd, MAX_INT);
  return {
    // Trả trước nhiều hơn giá nhà thì vẫn còn thuế, bảo hiểm và HOA.
    monthlyUpkeepUsd: { lt: max },
    OR: [
      { priceUsd: { lte: noPmiPrice }, monthlyNoDownUsd: { lt: withoutPmiUsd } },
      { priceUsd: { gt: noPmiPrice }, monthlyNoDownPmiUsd: { lt: withPmiUsd } },
    ],
  };
}

export function filtersToWhere(filters: Partial<ListingFilters>): Prisma.ListingWhereInput {
  const { state, city, zip, minPrice, maxPrice, beds, baths, type, status } = filters;
  const { minSqft, minYear, maxHoa, keyword, openHouse, maxMonthly, downUsd } = filters;
  const { minGarage, maxStories, features } = filters;
  return {
    deletedAt: null,
    ...(status ? { status } : {}),
    ...(state ? { state } : {}),
    ...(city ? { city: { equals: city, mode: 'insensitive' } } : {}),
    ...(zip ? { postalCode: zip } : {}),
    ...(type ? { type } : {}),
    ...(beds !== undefined ? { beds: { gte: beds } } : {}),
    ...(baths !== undefined ? { baths: { gte: baths } } : {}),
    ...(minPrice !== undefined || maxPrice !== undefined
      ? {
          priceUsd: {
            ...(minPrice !== undefined ? { gte: minPrice } : {}),
            ...(maxPrice !== undefined ? { lte: maxPrice } : {}),
          },
        }
      : {}),
    ...(maxMonthly !== undefined ? { AND: monthlyWhere(maxMonthly, downUsd) } : {}),
    // So sánh với NULL luôn sai, nên nhà thiếu diện tích hay năm xây tự bị loại.
    ...(minSqft !== undefined ? { sqft: { gte: minSqft } } : {}),
    ...(minYear !== undefined ? { yearBuilt: { gte: minYear } } : {}),
    ...(minGarage !== undefined ? { garageSpaces: { gte: minGarage } } : {}),
    ...(maxStories !== undefined ? { stories: { lte: maxStories } } : {}),
    ...(features ? { features: { hasEvery: listedFeatures(features) } } : {}),
    ...(maxHoa !== undefined
      ? { OR: [{ hoaMonthlyUsd: null }, { hoaMonthlyUsd: { lte: maxHoa } }] }
      : {}),
    ...(keyword ? { description: contains(keyword) } : {}),
    // Cuối tuần bắt đầu khác lúc nhau giữa các múi giờ.
    ...(openHouse
      ? {
          openHouses: {
            some: {
              OR: TIME_ZONES.map((timeZone) => {
                const { from, to } = weekendIn(timeZone);
                return { timeZone, startsAt: { lt: to }, endsAt: { gt: from } };
              }),
            },
          },
        }
      : {}),
  };
}

/** Keyset: so sánh (giá trị sắp xếp, id) với cursor, không dùng offset nên không lệch khi dữ liệu đổi. */
function keysetWhere(sort: ListingFilters['sort'], cursor?: string): Prisma.ListingWhereInput {
  const decoded = cursor ? decodeCursor(cursor) : null;
  if (!decoded || typeof decoded.id !== 'string') return {};
  const { id, v } = decoded;
  if (sort === 'newest') {
    const at = new Date(String(v));
    if (Number.isNaN(at.getTime())) return {};
    return { OR: [{ listedAt: { lt: at } }, { listedAt: at, id: { lt: id } }] };
  }
  const price = Number(v);
  if (!Number.isFinite(price)) return {};
  return sort === 'price_asc'
    ? { OR: [{ priceUsd: { gt: price } }, { priceUsd: price, id: { gt: id } }] }
    : { OR: [{ priceUsd: { lt: price } }, { priceUsd: price, id: { lt: id } }] };
}

const ORDER_BY: Record<ListingFilters['sort'], Prisma.ListingOrderByWithRelationInput[]> = {
  newest: [{ listedAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ priceUsd: 'asc' }, { id: 'asc' }],
  price_desc: [{ priceUsd: 'desc' }, { id: 'desc' }],
};

/** Số id tối đa lấy từ truy vấn khung bản đồ trước khi lọc tiếp bằng bộ lọc khác. */
const BBOX_CANDIDATES = 1000;

const METERS_PER_MILE = 1609.344;
/** Ít hơn thực tế một chút, để khung tìm luôn chứa trọn hình tròn. */
const MILES_PER_DEGREE = 68.7;

const LAST: Prisma.ListingOrderByWithRelationInput[] = [{ listedAt: 'desc' }, { id: 'desc' }];
export const MANAGED_ORDER: Record<ManagedSort, Prisma.ListingOrderByWithRelationInput[]> = {
  newest: LAST,
  priceHigh: [{ priceUsd: 'desc' }, ...LAST],
  priceLow: [{ priceUsd: 'asc' }, ...LAST],
  messages: [{ leads: { _count: 'desc' } }, ...LAST],
  saves: [{ saved: { _count: 'desc' } }, ...LAST],
};
/** Vừa gỡ đứng đầu, để người lỡ tay thấy ngay. */
export const REMOVED_ORDER: Prisma.ListingOrderByWithRelationInput[] = [
  { deletedAt: 'desc' },
  { id: 'desc' },
];

const DAY_MS = 86_400_000;

/** Chỉ tính nhà đang rao: nhà đã bán hay ngừng bán thì không cần sửa nữa. */
function needsWhere(needs: HomeNeed): Prisma.ListingWhereInput {
  const onMarket = { status: { in: ['active', 'pending'] } } satisfies Prisma.ListingWhereInput;
  if (needs === 'photos') return { ...onMarket, photos: { none: {} } };
  if (needs === 'details') {
    return {
      ...onMarket,
      OR: [
        { description: '' },
        // Đất trống không có diện tích ở hay năm xây.
        { type: { not: 'land' }, OR: [{ sqft: null }, { yearBuilt: null }] },
      ],
    };
  }
  const since = new Date(Date.now() - QUIET_DAYS * DAY_MS);
  return {
    status: 'active',
    listedAt: { lt: since },
    leads: { none: { createdAt: { gte: since } } },
  };
}

/**
 * Nhà của công ty và nhà của chính người gọi, đã gỡ hoặc chưa. `scope` là `null` thì lấy mọi nhà (ADMIN). Không gồm
 * nhà từ MLS: có thể là hàng nghìn căn mà không ai sửa được ở đây.
 */
export function managedWhere(
  scope: { agentId: string; brokerageId: string | null } | null,
  { text, agentId, needs }: Pick<ManagedListingQuery, 'text' | 'agentId' | 'needs'>,
  isRemoved = false,
): Prisma.ListingWhereInput {
  return {
    AND: [
      { deletedAt: isRemoved ? { not: null } : null, source: { in: OWN_LISTING_SOURCES } },
      agentId ? { agentId: agentId === NOBODY ? null : agentId } : {},
      needs ? needsWhere(needs) : {},
      scope
        ? {
            OR: [
              { agentId: scope.agentId },
              ...(scope.brokerageId ? [{ brokerageId: scope.brokerageId }] : []),
            ],
          }
        : {},
      ...wordsOf(text).map((word) => {
        return {
          OR: [
            { addressLine: contains(word) },
            { city: contains(word) },
            { state: { equals: word, mode: 'insensitive' } as const },
            { postalCode: { startsWith: word } },
          ],
        };
      }),
    ],
  };
}

@Injectable()
export class ListingsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Lấy `limit + 1` để biết còn trang sau. */
  search({ limit, cursor, agentId, ...filters }: ListingSearch): Promise<CardRow[]> {
    return this.prisma.listing.findMany({
      where: { AND: [filtersToWhere(filters), { agentId }, keysetWhere(filters.sort, cursor)] },
      orderBy: ORDER_BY[filters.sort],
      take: limit + 1,
      select: cardSelect(),
    });
  }

  /**
   * Điều kiện "nằm trong khung bản đồ". Khung ít nhà thì lấy id qua index GiST trên biểu thức
   * `ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)` (tạo trong migration init). Khung đông nhà
   * thì so thẳng toạ độ: cắt bớt id trước khi lọc sẽ làm mất nhà khớp bộ lọc.
   */
  private async insideBbox([west, south, east, north]: Bbox): Promise<Prisma.ListingWhereInput> {
    const rows = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Listing"
      WHERE "deletedAt" IS NULL
        AND ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
            && ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)
      LIMIT ${BBOX_CANDIDATES + 1}
    `;
    if (rows.length <= BBOX_CANDIDATES) return { id: { in: rows.map((row) => row.id) } };
    return { longitude: { gte: west, lte: east }, latitude: { gte: south, lte: north } };
  }

  async inBbox({ bbox, limit, ...filters }: ListingMapQuery): Promise<CardRow[]> {
    return this.prisma.listing.findMany({
      where: { AND: [filtersToWhere(filters), await this.insideBbox(bbox)] },
      orderBy: ORDER_BY.newest,
      take: limit,
      select: cardSelect(),
    });
  }

  /**
   * Nhà đang bán cách `center` tối đa `radiusMiles`, gần nhất trước. Khung chữ nhật dùng index GiST của
   * `insideBbox`, rồi mới đo khoảng cách thật.
   */
  async near(
    { latitude, longitude }: RoughPoint,
    radiusMiles: number,
    limit: number,
  ): Promise<{ row: CardRow; miles: number }[]> {
    const tall = radiusMiles / MILES_PER_DEGREE;
    // Càng gần cực thì một độ kinh càng ngắn.
    const edge = Math.min(Math.abs(latitude) + tall, 89);
    const wide = tall / Math.cos((edge * Math.PI) / 180);
    const found = await this.prisma.$queryRaw<{ id: string; miles: number }[]>`
      SELECT id, miles FROM (
        SELECT id, ST_DistanceSphere(
          ST_SetSRID(ST_MakePoint(longitude, latitude), 4326),
          ST_SetSRID(ST_MakePoint(${longitude}::float8, ${latitude}::float8), 4326)
        ) / ${METERS_PER_MILE}::float8 AS miles
        FROM "Listing"
        WHERE status = 'active' AND "deletedAt" IS NULL
          AND ST_SetSRID(ST_MakePoint(longitude, latitude), 4326) && ST_MakeEnvelope(
            ${longitude - wide}::float8, ${latitude - tall}::float8,
            ${longitude + wide}::float8, ${latitude + tall}::float8, 4326
          )
      ) home
      WHERE miles <= ${radiusMiles}::float8
      ORDER BY miles, id
      LIMIT ${limit}
    `;
    const rows = await this.prisma.listing.findMany({
      where: { ...ACTIVE, id: { in: found.map(({ id }) => id) } },
      select: cardSelect(),
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    return found.flatMap(({ id, miles }) => {
      const row = byId.get(id);
      return row ? [{ row, miles }] : [];
    });
  }

  /**
   * Điểm giữa của những nhà từng có ở một nơi, kể cả đã bán. Thành phố không kèm bang thì lấy bang có
   * nhiều nhà nhất, vì trung bình của hai thành phố trùng tên rơi vào giữa đồng.
   */
  async centerOf(place: NearbyPlace): Promise<RoughPoint | null> {
    const [area] = await this.prisma.listing.groupBy({
      by: ['state'],
      where: filtersToWhere(place),
      _avg: { latitude: true, longitude: true },
      orderBy: [{ _count: { id: 'desc' } }, { state: 'asc' }],
      take: 1,
    });
    const { latitude, longitude } = area?._avg ?? {};
    return latitude != null && longitude != null ? { latitude, longitude } : null;
  }

  async countMatching({ bbox, ...filters }: ListingRelaxQuery): Promise<number> {
    const inBox = bbox ? await this.insideBbox(bbox) : {};
    return this.prisma.listing.count({ where: { AND: [filtersToWhere(filters), inBox] } });
  }

  /** Số nhà khi bỏ riêng từng điều kiện trong `names`. */
  async countWithout(
    { bbox, ...filters }: ListingRelaxQuery,
    names: FilterName[],
  ): Promise<RelaxedFilter[]> {
    const inBox = bbox ? await this.insideBbox(bbox) : {};
    return Promise.all(
      names.map(async (filter) => {
        const dropped = Object.fromEntries(FILTER_FIELDS[filter].map((key) => [key, undefined]));
        const count = await this.prisma.listing.count({
          where: {
            AND: [filtersToWhere({ ...filters, ...dropped }), filter === 'place' ? {} : inBox],
          },
        });
        return { filter, count };
      }),
    );
  }

  /**
   * Mọi thành phố đang có nhà bán, nhiều nhà trước, kèm ảnh bìa của căn mới nhất có ảnh. Điều kiện nhà
   * đang bán phải viết thẳng trong câu để dùng được index `Listing_active_city_idx` (migration viết tay).
   */
  activeCities(): Promise<ListingArea[]> {
    return this.prisma.$queryRaw<ListingArea[]>`
      SELECT area.city, area.state, area.count, area."minPriceUsd", cover.url AS "photoUrl", area.longitude
      FROM (
        SELECT state, city, count(*)::int AS count, min("priceUsd") AS "minPriceUsd",
          round(avg(longitude))::int AS longitude
        FROM "Listing"
        WHERE status = 'active' AND "deletedAt" IS NULL
        GROUP BY state, city
      ) area
      LEFT JOIN LATERAL (
        SELECT photo.url
        FROM "Listing" home
        CROSS JOIN LATERAL (
          SELECT url FROM "ListingPhoto" WHERE "listingId" = home.id ORDER BY position LIMIT 1
        ) photo
        WHERE home.status = 'active' AND home."deletedAt" IS NULL
          AND home.state = area.state AND home.city = area.city
        ORDER BY home."listedAt" DESC, home.id DESC
        LIMIT 1
      ) cover ON true
      ORDER BY area.count DESC, area.city, area.state
    `;
  }

  /** Mọi cách viết tên thành phố của một bang, cách dùng nhiều nhất xếp trước. */
  async cityNames(state: string): Promise<string[]> {
    const rows = await this.prisma.listing.groupBy({
      by: ['city'],
      where: { state, deletedAt: null },
      orderBy: [{ _count: { id: 'desc' } }, { city: 'asc' }],
    });
    return rows.map((row) => row.city);
  }

  /** Số nhà đang bán theo từng ZIP. Không truyền `area` thì lấy cả nước. */
  async activeZips(area?: { state: string; cities: string[] }) {
    const rows = await this.prisma.listing.groupBy({
      by: ['state', 'city', 'postalCode'],
      where: { ...ACTIVE, ...(area && { state: area.state, city: { in: area.cities } }) },
      _count: { id: true },
      orderBy: [{ state: 'asc' }, { city: 'asc' }, { postalCode: 'asc' }],
    });
    return rows.map(({ state, city, postalCode, _count }) => ({
      state,
      city,
      zip: postalCode,
      count: _count.id,
    }));
  }

  findSimilarBase(id: string) {
    return this.prisma.listing.findFirst({
      where: { id, deletedAt: null },
      select: { state: true, city: true, type: true, priceUsd: true },
    });
  }

  /** Nhà đang bán cùng thành phố, `take` căn rẻ hơn và `take` căn đắt hơn có giá gần nhất. */
  async nearPrice(
    id: string,
    { state, city, priceUsd }: { state: string; city: string; priceUsd: number },
    take: number,
  ): Promise<CardRow[]> {
    const near = (price: Prisma.IntFilter, order: Prisma.SortOrder) =>
      this.prisma.listing.findMany({
        where: { ...ACTIVE, state, city, id: { not: id }, priceUsd: price },
        orderBy: [{ priceUsd: order }, { id: 'asc' }],
        take,
        select: cardSelect(),
      });
    const [below, above] = await Promise.all([
      near({ lt: priceUsd }, 'desc'),
      near({ gte: priceUsd }, 'asc'),
    ]);
    return [...below, ...above];
  }

  findDetail(id: string): Promise<DetailRow | null> {
    // Đã bán hoặc gỡ vẫn trả (SEO), chỉ xoá mềm mới ẩn.
    return this.prisma.listing.findFirst({
      where: { id, deletedAt: null },
      select: detailSelect(),
    });
  }

  async listManaged(
    where: Prisma.ListingWhereInput,
    orderBy: Prisma.ListingOrderByWithRelationInput[],
    skip: number,
    take: number,
  ): Promise<ManagedRow[]> {
    const rows = await this.prisma.listing.findMany({
      where,
      orderBy,
      skip,
      take,
      select: managedSelect(),
    });
    const interest = await this.interestIn(rows.map(({ id }) => id));
    return rows.map((row) => ({ ...row, _count: interest(row.id) }));
  }

  /**
   * Chỉ đếm cho những nhà của một trang. `_count` trong `select` thì Prisma đếm lượt lưu và khách của
   * mọi nhà trên hệ thống rồi mới lấy ra vài căn.
   */
  private async interestIn(ids: string[]): Promise<(id: string) => Interest> {
    const query = {
      by: ['listingId' as const],
      where: { listingId: { in: ids } },
      _count: { listingId: true as const },
    };
    const [saved, leads] = await Promise.all([
      this.prisma.savedHome.groupBy(query),
      this.prisma.lead.groupBy(query),
    ]);
    const toMap = (rows: typeof saved) =>
      new Map(rows.map(({ listingId, _count }) => [listingId, _count.listingId]));
    const [savedOf, leadsOf] = [toMap(saved), toMap(leads)];
    return (id) => ({ saved: savedOf.get(id) ?? 0, leads: leadsOf.get(id) ?? 0 });
  }

  /** Mọi trường của form, để file tải về đưa lên lại được. */
  forExport(
    where: Prisma.ListingWhereInput,
    orderBy: Prisma.ListingOrderByWithRelationInput[],
    take: number,
  ) {
    return this.prisma.listing.findMany({
      where,
      orderBy,
      take,
      select: {
        ...EDITABLE_SELECT,
        agentId: true,
        agent: { select: { displayName: true } },
        _count: { select: { saved: true, leads: true } },
      },
    });
  }

  findOwners(ids: string[]) {
    return this.prisma.listing.findMany({
      where: { id: { in: ids }, deletedAt: null },
      select: { id: true, agentId: true, brokerageId: true, source: true },
    });
  }

  /** Nhà công ty (hoặc chính người này) đã có ở các ZIP đó. */
  findAddresses(owner: { agentId: string; brokerageId: string | null }, postalCodes: string[]) {
    const { agentId, brokerageId } = owner;
    return this.prisma.listing.findMany({
      where: {
        ...(brokerageId ? { brokerageId } : { agentId }),
        deletedAt: null,
        postalCode: { in: postalCodes },
      },
      select: { addressLine: true, postalCode: true },
    });
  }

  count(where: Prisma.ListingWhereInput): Promise<number> {
    return this.prisma.listing.count({ where });
  }

  /** Số nhà ở từng trạng thái. */
  async countManaged(where: Prisma.ListingWhereInput): Promise<Map<ListingStatus, number>> {
    const rows = await this.prisma.listing.groupBy({ by: ['status'], where, _count: true });
    return new Map(rows.map(({ status, _count }) => [status, _count]));
  }

  /** Công ty của nhà, để ghi nhật ký đúng công ty khi ADMIN sửa hộ. */
  async findBrokerageId(id: string): Promise<string | null> {
    const row = await this.prisma.listing.findUnique({
      where: { id },
      select: { brokerageId: true },
    });
    return row?.brokerageId ?? null;
  }

  /** Người đã lưu nhà này, trong số `among`. */
  async saversOf(id: string, among: string[]): Promise<string[]> {
    const rows = await this.prisma.savedHome.findMany({
      where: { listingId: id, userId: { in: among } },
      select: { userId: true },
    });
    return rows.map(({ userId }) => userId);
  }

  findAddress(id: string) {
    return this.prisma.listing.findFirst({
      where: { id, deletedAt: null },
      select: { addressLine: true, city: true, state: true, postalCode: true },
    });
  }

  /** Lưu cả tên công ty lúc đăng, vì trang nhà phải ghi rõ môi giới niêm yết. */
  async create(
    data: Omit<CreateListingInput, 'agentId'> & { latitude: number; longitude: number },
    owner: { agentId: string; brokerageId: string | null },
  ): Promise<{ id: string }> {
    const brokerage = owner.brokerageId
      ? await this.prisma.brokerage.findUnique({
          where: { id: owner.brokerageId },
          select: { name: true },
        })
      : null;
    return this.prisma.listing.create({
      data: {
        ...data,
        ...owner,
        listingBrokerageName: brokerage?.name ?? null,
        priceEvents: { create: { priceUsd: data.priceUsd, status: data.status ?? 'active' } },
      },
      select: { id: true },
    });
  }

  /** Đổi giá hoặc trạng thái thì ghi thêm một dòng lịch sử trong cùng transaction. */
  update(
    id: string,
    data: UpdateListingInput | Prisma.ListingUncheckedUpdateInput,
  ): Promise<{ id: string; brokerageId: string | null; before: EditableRow }> {
    return this.prisma.$transaction(async (tx) => {
      // Khoá dòng: hai người sửa cùng lúc thì người sau thấy đúng giá người trước vừa đặt.
      await tx.$queryRaw`SELECT 1 FROM "Listing" WHERE "id" = ${id} FOR UPDATE`;
      const before = await tx.listing.findUniqueOrThrow({
        where: { id },
        select: EDITABLE_SELECT,
      });
      const after = await tx.listing.update({
        where: { id },
        data,
        select: { id: true, brokerageId: true, priceUsd: true, status: true },
      });
      if (before.priceUsd !== after.priceUsd || before.status !== after.status) {
        await tx.listingPriceEvent.create({
          data: {
            listingId: id,
            priceUsd: after.priceUsd,
            previousPriceUsd: before.priceUsd,
            status: after.status,
          },
          select: { id: true },
        });
      }
      return { id: after.id, brokerageId: after.brokerageId, before };
    });
  }

  /**
   * Đổi người phụ trách. Khách cũ ở lại với người đang chăm sóc. Nhà chưa có công ty thì về công ty
   * của người nhận, kèm những khách chưa ai đọc được. `null` nếu nhà thuộc công ty khác.
   */
  assign(
    id: string,
    to: { id: string; brokerageId: string; brokerageName: string },
  ): Promise<{ from: { id: string; displayName: string } | null } | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT 1 FROM "Listing" WHERE "id" = ${id} FOR UPDATE`;
      const before = await tx.listing.findUniqueOrThrow({
        where: { id },
        select: {
          brokerageId: true,
          listingBrokerageName: true,
          agent: { select: { id: true, displayName: true } },
        },
      });
      if (before.brokerageId && before.brokerageId !== to.brokerageId) return null;
      await tx.listing.update({
        where: { id },
        data: {
          agentId: to.id,
          brokerageId: to.brokerageId,
          listingBrokerageName: before.listingBrokerageName ?? to.brokerageName,
        },
        select: { id: true },
      });
      if (!before.brokerageId) {
        await tx.lead.updateMany({
          where: {
            listingId: id,
            brokerageId: null,
            OR: [
              { assignedAgentId: null },
              { assignee: { role: { notIn: ['AGENT', 'BROKER_ADMIN'] } } },
            ],
          },
          // Khách của căn này nay có người lo, nên xếp lại vào cuộc trò chuyện của họ với người đó.
          data: { brokerageId: to.brokerageId, assignedAgentId: to.id, threadId: null },
        });
        await placeLoose(tx, { listingId: id });
      }
      return { from: before.agent };
    });
  }

  softDelete(id: string): Promise<{ id: string; brokerageId: string | null }> {
    return this.prisma.listing.update({
      where: { id },
      data: { deletedAt: new Date() },
      select: { id: true, brokerageId: true },
    });
  }

  /** Trang nhà được lập chỉ mục. Xếp theo id để một nhà không đổi lô khi giá hay ngày đăng đổi. */
  async sitemapPage(page: number, take: number) {
    const [rows, total] = await Promise.all([
      this.prisma.listing.findMany({
        where: INDEXED,
        orderBy: { id: 'asc' },
        skip: page * take,
        take,
        select: {
          id: true,
          addressLine: true,
          city: true,
          state: true,
          postalCode: true,
          updatedAt: true,
        },
      }),
      this.prisma.listing.count({ where: INDEXED }),
    ]);
    return { rows, total };
  }
}
