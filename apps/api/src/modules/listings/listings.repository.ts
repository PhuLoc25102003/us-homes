import { Injectable } from '@nestjs/common';
import type {
  CreateListingInput,
  ListingArea,
  ListingFilters,
  ListingMapQuery,
  ManagedListingQuery,
  UpdateListingInput,
} from '@homes/shared';
import { BaseRepository } from '../../common/base/base.repository';
import { decodeCursor } from '../../common/base/pagination';
import type { Prisma } from '../../generated/prisma/client';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';

/** Card chỉ lấy đúng trường cần: không mô tả dài, chỉ một ảnh bìa. */
export const CARD_SELECT = {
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
  listedAt: true,
  photos: { select: { url: true }, orderBy: { position: 'asc' as const }, take: 1 },
} satisfies Prisma.ListingSelect;

const MANAGED_SELECT = {
  ...CARD_SELECT,
  agentId: true,
  brokerageId: true,
  agent: { select: { displayName: true } },
} satisfies Prisma.ListingSelect;

export type ManagedRow = Prisma.ListingGetPayload<{ select: typeof MANAGED_SELECT }>;

export type CardRow = Prisma.ListingGetPayload<{ select: typeof CARD_SELECT }>;

const DETAIL_SELECT = {
  ...CARD_SELECT,
  description: true,
  lotSqft: true,
  yearBuilt: true,
  hoaMonthlyUsd: true,
  propertyTaxYearlyUsd: true,
  source: true,
  listingBrokerageName: true,
  updatedAt: true,
  photos: {
    select: { url: true, alt: true, width: true, height: true },
    orderBy: { position: 'asc' as const },
  },
  agent: { select: { id: true, displayName: true } },
} satisfies Prisma.ListingSelect;

export type DetailRow = Prisma.ListingGetPayload<{ select: typeof DETAIL_SELECT }>;

const FEATURED_SELECT = {
  ...CARD_SELECT,
  photos: { select: { url: true, light: true }, orderBy: { position: 'asc' as const } },
} satisfies Prisma.ListingSelect;

type FeaturedRow = Prisma.ListingGetPayload<{ select: typeof FEATURED_SELECT }>;

/** Nhà khách xem được và đang bán. */
export const ACTIVE = { status: 'active', deletedAt: null } satisfies Prisma.ListingWhereInput;
/** Nhà được Google lập chỉ mục. Đã bán hoặc gỡ vẫn có trang, nhưng trang đó đặt `noindex`. */
const INDEXED = {
  status: { in: ['active', 'pending'] },
  deletedAt: null,
} satisfies Prisma.ListingWhereInput;

export function filtersToWhere(filters: Partial<ListingFilters>): Prisma.ListingWhereInput {
  const { state, city, zip, minPrice, maxPrice, beds, baths, type, status } = filters;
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

@Injectable()
export class ListingsRepository extends BaseRepository {
  constructor(prisma: PrismaService) {
    super(prisma);
  }

  /** Lấy `limit + 1` để biết còn trang sau. */
  search(filters: ListingFilters, limit: number, cursor?: string): Promise<CardRow[]> {
    return this.prisma.listing.findMany({
      where: { AND: [filtersToWhere(filters), keysetWhere(filters.sort, cursor)] },
      orderBy: ORDER_BY[filters.sort],
      take: limit + 1,
      select: CARD_SELECT,
    });
  }

  /**
   * Nhà trong khung bản đồ. Điều kiện `&&` với `ST_MakeEnvelope` dùng index GiST trên biểu thức
   * `ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)` (tạo trong migration init).
   */
  async inBbox({ bbox, limit, ...filters }: ListingMapQuery): Promise<CardRow[]> {
    const [west, south, east, north] = bbox;
    const ids = await this.prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Listing"
      WHERE "deletedAt" IS NULL
        AND ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)
            && ST_MakeEnvelope(${west}, ${south}, ${east}, ${north}, 4326)
      LIMIT ${BBOX_CANDIDATES}
    `;
    return this.prisma.listing.findMany({
      where: { AND: [filtersToWhere(filters), { id: { in: ids.map((row) => row.id) } }] },
      orderBy: ORDER_BY.newest,
      take: limit,
      select: CARD_SELECT,
    });
  }

  /** Nhà mới nhất có đủ ảnh ngày và đêm; chưa nhà nào có thì lấy nhà mới nhất có ảnh. */
  async findFeatured(): Promise<FeaturedRow | null> {
    const newest = (where: Prisma.ListingWhereInput) =>
      this.prisma.listing.findFirst({
        where: { ...ACTIVE, ...where },
        orderBy: ORDER_BY.newest,
        select: FEATURED_SELECT,
      });
    return (
      (await newest({
        AND: [{ photos: { some: { light: 'day' } } }, { photos: { some: { light: 'night' } } }],
      })) ?? newest({ photos: { some: {} } })
    );
  }

  /** Thành phố đang có nhà bán, nhiều nhà xếp trước, kèm ảnh của nhà mới nhất ở đó. */
  async activeAreas(take: number): Promise<{ areas: ListingArea[]; totalHomes: number }> {
    const [groups, totalHomes] = await Promise.all([
      this.prisma.listing.groupBy({
        by: ['state', 'city'],
        where: ACTIVE,
        _count: { id: true },
        _min: { priceUsd: true },
        orderBy: [{ _count: { id: 'desc' } }, { city: 'asc' }, { state: 'asc' }],
        take,
      }),
      this.prisma.listing.count({ where: ACTIVE }),
    ]);
    const areas = await Promise.all(
      groups.map(async ({ state, city, _count, _min }) => {
        const photo = await this.prisma.listingPhoto.findFirst({
          where: { listing: { ...ACTIVE, state, city } },
          orderBy: [{ listing: { listedAt: 'desc' } }, { listingId: 'desc' }, { position: 'asc' }],
          select: { url: true },
        });
        return {
          city,
          state,
          count: _count.id,
          minPriceUsd: _min.priceUsd ?? 0,
          photoUrl: photo?.url ?? null,
        };
      }),
    );
    return { areas, totalHomes };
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
        select: CARD_SELECT,
      });
    const [below, above] = await Promise.all([
      near({ lt: priceUsd }, 'desc'),
      near({ gte: priceUsd }, 'asc'),
    ]);
    return [...below, ...above];
  }

  findDetail(id: string): Promise<DetailRow | null> {
    // Đã bán hoặc gỡ vẫn trả (SEO), chỉ xoá mềm mới ẩn.
    return this.prisma.listing.findFirst({ where: { id, deletedAt: null }, select: DETAIL_SELECT });
  }

  /** Nhà của công ty và nhà của chính người gọi. `scope` là `null` thì lấy mọi nhà (ADMIN). */
  listManaged(
    scope: { agentId: string; brokerageId: string | null } | null,
    { status, cursor, limit }: ManagedListingQuery,
  ): Promise<ManagedRow[]> {
    const { agentId, brokerageId } = scope ?? {};
    return this.prisma.listing.findMany({
      where: {
        AND: [
          { deletedAt: null, ...(status && { status }) },
          scope ? { OR: [{ agentId }, ...(brokerageId ? [{ brokerageId }] : [])] } : {},
          keysetWhere('newest', cursor),
        ],
      },
      orderBy: ORDER_BY.newest,
      take: limit + 1,
      select: MANAGED_SELECT,
    });
  }

  findAddress(id: string) {
    return this.prisma.listing.findFirst({
      where: { id, deletedAt: null },
      select: { addressLine: true, city: true, state: true, postalCode: true },
    });
  }

  /** Lưu cả tên công ty lúc đăng, vì trang nhà phải ghi rõ môi giới niêm yết. */
  async create(
    data: CreateListingInput & { latitude: number; longitude: number },
    owner: { agentId: string; brokerageId: string | null },
  ): Promise<{ id: string }> {
    const brokerage = owner.brokerageId
      ? await this.prisma.brokerage.findUnique({
          where: { id: owner.brokerageId },
          select: { name: true },
        })
      : null;
    return this.prisma.listing.create({
      data: { ...data, ...owner, listingBrokerageName: brokerage?.name ?? null },
      select: { id: true },
    });
  }

  update(
    id: string,
    data: UpdateListingInput,
  ): Promise<{ id: string; brokerageId: string | null }> {
    return this.prisma.listing.update({
      where: { id },
      data,
      select: { id: true, brokerageId: true },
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
