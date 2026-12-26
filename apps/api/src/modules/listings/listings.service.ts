import { HttpStatus, Injectable } from '@nestjs/common';
import {
  type ActivityChange,
  areaPath,
  ERROR_CODES,
  FILTER_FIELDS,
  FILTER_NAMES,
  homeRoomsSchema,
  knownFeatures,
  MIN_LISTINGS_TO_INDEX,
  NEARBY_RADII_MILES,
  slugify,
  type CreateListingInput,
  type HomeRoom,
  type ListingCard,
  type ListingDetail,
  type ListingBoundaryQuery,
  type ListingExportQuery,
  type ListingMapQuery,
  type ListingRelaxQuery,
  type ListingSearch,
  type ManagedListing,
  type ManagedListingQuery,
  type NearbyHomes,
  type NearbyHomesInput,
  type NearbyPlace,
  type PriceEvent,
  type UpdateListingInput,
} from '@homes/shared';
import { canManageListing } from '../../common/auth/can-manage-listing';
import { cursorPage, ok, pageOf } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { BoundaryService } from '../../infrastructure/geocoding/boundary.service';
import {
  type GeoPoint,
  GeocodingService,
  type PostalAddress,
} from '../../infrastructure/geocoding/geocoding.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import type { AssigneeRow } from '../brokerages/brokerages.repository';
import { BrokeragesService, invalidAssignee } from '../brokerages/brokerages.service';
import {
  CARD_PHOTOS,
  type CardRow,
  type DetailRow,
  type EditableRow,
  ListingsRepository,
  type ManagedRow,
  MANAGED_ORDER,
  managedWhere,
  PRICE_HISTORY_LENGTH,
  priceCutSince,
  REMOVED_ORDER,
} from './listings.repository';
import { tableFile } from '../../common/base/table-file';
import { listingsTable } from './listings-csv';
import { toOpenHouse } from './open-houses.service';

const isOnMarket = ({ status }: CardRow) => status === 'active' || status === 'pending';

/** So với giá 14 ngày trước, nên tăng rồi giảm về giá cũ không được tính là giảm giá. */
function priceCut(row: CardRow): number | null {
  const { priceUsd, priceEvents } = row;
  const [first] = priceEvents;
  if (!first || !isOnMarket(row)) return null;
  const cut = (first.previousPriceUsd ?? first.priceUsd) - priceUsd;
  return cut > 0 ? cut : null;
}

export function toCard(row: CardRow): ListingCard {
  const [openHouse] = row.openHouses;
  return {
    id: row.id,
    status: row.status,
    type: row.type,
    priceUsd: row.priceUsd,
    beds: row.beds,
    baths: row.baths,
    sqft: row.sqft,
    addressLine: row.addressLine,
    city: row.city,
    state: row.state,
    postalCode: row.postalCode,
    latitude: row.latitude,
    longitude: row.longitude,
    hoaMonthlyUsd: row.hoaMonthlyUsd,
    propertyTaxYearlyUsd: row.propertyTaxYearlyUsd,
    coverPhotoUrl: row.photos[0]?.url ?? null,
    photoUrls: row.photos.slice(0, CARD_PHOTOS).map(({ url }) => url),
    listedAt: row.listedAt.toISOString(),
    priceCutUsd: priceCut(row),
    nextOpenHouse: openHouse && isOnMarket(row) ? toOpenHouse(openHouse) : null,
  };
}

function toPriceHistory(events: DetailRow['priceEvents']): PriceEvent[] {
  return events
    .map(({ createdAt, priceUsd, previousPriceUsd, status }, index) => ({
      at: createdAt.toISOString(),
      priceUsd,
      changeUsd: previousPriceUsd === null ? null : priceUsd - previousPriceUsd,
      status: status === events[index + 1]?.status ? null : status,
    }))
    .slice(0, PRICE_HISTORY_LENGTH);
}

/** Cùng điều kiện với trang của agent, để thẻ ở trang nhà không dẫn tới trang 404. */
function toPublicAgent(agent: DetailRow['agent'], siteId?: string): ListingDetail['agent'] {
  if (
    !agent?.agentProfile?.isPublished ||
    agent.deletedAt ||
    agent.lockedAt ||
    agent.brokerageId !== siteId
  ) {
    return null;
  }
  if (agent.role !== 'AGENT' && agent.role !== 'BROKER_ADMIN') return null;
  const { id, displayName, licenseNumber, agentProfile } = agent;
  return { id, displayName, licenseNumber, photoUrl: agentProfile.photoUrl };
}

/** Dữ liệu cũ hay sai dạng thì coi như chưa ghi phòng nào. */
const roomsOf = (stored: unknown): HomeRoom[] => homeRoomsSchema.catch([]).parse(stored);

function toDetail(row: DetailRow, siteId?: string): ListingDetail {
  const since = priceCutSince();
  const recent = row.priceEvents.filter(({ createdAt }) => createdAt > since);
  return {
    ...toCard({ ...row, priceEvents: recent.slice(-1) }),
    priceHistory: toPriceHistory(row.priceEvents),
    description: row.description,
    lotSqft: row.lotSqft,
    yearBuilt: row.yearBuilt,
    stories: row.stories,
    garageSpaces: row.garageSpaces,
    renovatedYear: row.renovatedYear,
    roofYear: row.roofYear,
    features: knownFeatures(row.features),
    rooms: roomsOf(row.rooms),
    photos: row.photos,
    attribution: {
      source: row.source,
      listingBrokerage: row.listingBrokerageName,
      updatedAt: (row.sourceUpdatedAt ?? row.updatedAt).toISOString(),
    },
    openHouses: isOnMarket(row) ? row.openHouses.map(toOpenHouse) : [],
    agent: toPublicAgent(row.agent, siteId),
  };
}

/** Khách quan tâm tới nhà là việc của người bán nhà đó và quản lý, không phải của đồng nghiệp. */
const seesInterest = ({ agentId }: { agentId: string | null }, user: CurrentUserData) =>
  user.role !== 'AGENT' || agentId === user.id;

function toManaged(row: ManagedRow, user: CurrentUserData): ManagedListing {
  const showsInterest = seesInterest(row, user);
  return {
    ...toCard(row),
    agentName: row.agent?.displayName ?? null,
    canEdit: canManageListing(row, user),
    savedCount: showsInterest ? row._count.saved : null,
    leadCount: showsInterest ? row._count.leads : null,
    removedAt: row.deletedAt?.toISOString() ?? null,
  };
}

const ADDRESS_FIELDS = ['addressLine', 'city', 'state', 'postalCode'] as const;

export interface HomeOwner {
  agentId: string;
  brokerageId: string | null;
}

/** Đủ cho mọi công ty nhỏ, vẫn chặn một file quá nặng. */
const MAX_EXPORT_HOMES = 5000;

const scopeOf = (user: CurrentUserData) =>
  user.role === 'ADMIN' ? null : { agentId: user.id, brokerageId: user.brokerageId };

const orderOf = ({ status, sort }: Pick<ManagedListingQuery, 'status' | 'sort'>) =>
  status === 'removed' && sort === 'newest' ? REMOVED_ORDER : MANAGED_ORDER[sort];

export function notFound(): AppError {
  return new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
}

/** Số thành phố tối đa ở phần "Theo khu vực" của trang chủ. */
const MAX_AREAS = 6;
const MAX_SIMILAR = 3;
/** Đủ để web xếp lại theo gu của khách mà không phải gửi gu đó lên đây. */
const MAX_NEARBY = 50;
/** Ít hơn số này thì tìm rộng thêm một bậc. */
const ENOUGH_NEARBY = 4;
/** Số gợi ý bỏ điều kiện khi không tìm thấy nhà. */
const MAX_RELAXED = 3;
/** Số ZIP tối đa ở trang thành phố. */
const MAX_ZIPS = 12;
/** Mỗi nhà có một URL cho mỗi ngôn ngữ, nên 5.000 nhà còn xa trần 50.000 URL của một sitemap. */
/** Mỗi nhà có một dòng cho từng ngôn ngữ, kèm link tới mọi bản dịch. Google nhận tối đa 50 MB một file. */
const SITEMAP_PAGE_SIZE = 2000;
/** Lấy dư ở mỗi phía giá để còn chọn nhà cùng loại. */
const SIMILAR_CANDIDATES = 12;

/** Phần của `items` không có trong `others`. Đếm từng mục: nhà có thể có hai phòng y hệt nhau. */
function without(items: readonly string[], others: readonly string[]): string[] {
  const left = [...others];
  return items.filter((item) => {
    const at = left.indexOf(item);
    if (at >= 0) left.splice(at, 1);
    return at < 0;
  });
}

/** Chỉ ghi mục bị bỏ và mục mới thêm: ghi cả danh sách thì không ai thấy đã đổi gì. */
function listChange(
  field: 'features' | 'rooms',
  before: EditableRow,
  input: UpdateListingInput,
): ActivityChange[] {
  if (input[field] === undefined) return [];
  const textOf = ({ kind, level, widthFt, lengthFt }: HomeRoom) =>
    `${kind}:${level}:${widthFt}x${lengthFt}`;
  const [from, to] =
    field === 'features'
      ? [before.features, input.features ?? []]
      : [roomsOf(before.rooms).map(textOf), (input.rooms ?? []).map(textOf)];
  const removed = without(from, to);
  const added = without(to, from);
  if (removed.length + added.length === 0) return [];
  return [{ field, from: removed.join(',') || null, to: added.join(',') || null }];
}

/** Trường nào thật sự đổi, kèm giá trị cũ và mới. Form gửi mọi trường, kể cả trường giữ nguyên. */
function changesOf(before: EditableRow, input: UpdateListingInput): ActivityChange[] {
  const fields = Object.keys(input) as (keyof UpdateListingInput)[];
  return fields.flatMap((field) => {
    if (field === 'features' || field === 'rooms') return listChange(field, before, input);
    const to = input[field];
    const from = before[field];
    return to === undefined || to === from ? [] : [{ field, from, to }];
  });
}

@Injectable()
export class ListingsService {
  constructor(
    private readonly listings: ListingsRepository,
    private readonly audit: AuditService,
    private readonly geocoding: GeocodingService,
    private readonly boundaries: BoundaryService,
    private readonly webCache: WebCacheService,
    private readonly brokerages: BrokeragesService,
    private readonly live: LiveService,
  ) {}

  async search(query: ListingSearch) {
    const rows = await this.listings.search(query);
    const page = cursorPage(rows, query.limit, (last) => ({
      id: last.id,
      v: query.sort === 'newest' ? last.listedAt.toISOString() : last.priceUsd,
    }));
    return { data: page.data.map(toCard), meta: page.meta };
  }

  async inBbox(query: ListingMapQuery) {
    return ok((await this.listings.inBbox(query)).map(toCard));
  }

  /** Tìm từ bán kính nhỏ nhất, nới dần tới khi đủ nhà. */
  async nearby(near: NearbyHomesInput['near']): Promise<NearbyHomes> {
    const center = 'latitude' in near ? near : await this.centerOf(near);
    let radiusMiles: number = NEARBY_RADII_MILES[0];
    if (!center) return { data: [], meta: { isPlaceFound: false, radiusMiles } };
    let homes: Awaited<ReturnType<ListingsRepository['near']>> = [];
    for (radiusMiles of NEARBY_RADII_MILES) {
      homes = await this.listings.near(center, radiusMiles, MAX_NEARBY);
      if (homes.length >= ENOUGH_NEARBY) break;
    }
    // Nới hết cỡ mà vẫn ít nhà thì nói bán kính vừa đủ chứa những căn đó.
    const farthest = homes.at(-1)?.miles ?? radiusMiles;
    return {
      data: homes.map(({ row, miles }) => ({
        ...toCard(row),
        distanceMiles: Math.round(miles * 10) / 10,
      })),
      meta: {
        isPlaceFound: true,
        radiusMiles: NEARBY_RADII_MILES.find((radius) => radius >= farthest) ?? radiusMiles,
      },
    };
  }

  /** Nơi chưa từng có nhà thì hỏi ranh giới của Census. */
  private async centerOf(place: NearbyPlace): Promise<GeoPoint | null> {
    const known = await this.listings.centerOf(place);
    if (known) return known;
    const points = (await this.boundaries.find(place))?.flat(2) ?? [];
    if (points.length === 0) return null;
    let [west, south, east, north] = [180, 90, -180, -90];
    for (const [longitude = 0, latitude = 0] of points) {
      west = Math.min(west, longitude);
      east = Math.max(east, longitude);
      south = Math.min(south, latitude);
      north = Math.max(north, latitude);
    }
    return { latitude: (south + north) / 2, longitude: (west + east) / 2 };
  }

  async count(query: ListingRelaxQuery) {
    return ok({ count: await this.listings.countMatching(query) });
  }

  async boundary(place: ListingBoundaryQuery) {
    const areas = await this.boundaries.find(place);
    return ok(areas ? { areas } : null);
  }

  /** Bỏ riêng một điều kiện nào thì có nhà. Chỉ tính những điều kiện đang dùng. */
  async relax(query: ListingRelaxQuery) {
    const used = FILTER_NAMES.filter(
      (name) =>
        FILTER_FIELDS[name].some((field) => query[field] !== undefined) ||
        (name === 'place' && query.bbox !== undefined),
    );
    const counts = await this.listings.countWithout(query, used);
    return ok(
      counts
        .filter(({ count }) => count > 0)
        .sort((a, b) => b.count - a.count)
        .slice(0, MAX_RELAXED),
    );
  }

  async areas() {
    const cities = await this.listings.activeCities();
    const totalHomes = cities.reduce((total, { count }) => total + count, 0);
    return { data: cities.slice(0, MAX_AREAS), meta: { totalHomes, totalAreas: cities.length } };
  }

  async cities() {
    return ok(await this.listings.activeCities());
  }

  /** URL bỏ dấu chấm và chữ hoa, nên phải so với tên có thật thay vì suy ngược. */
  async areaName(state: string, citySlug: string) {
    const names = await this.listings.cityNames(state);
    const spellings = names.filter((name) => slugify(name) === citySlug);
    const [city] = spellings;
    if (!city) return ok(null);
    const counts = new Map<string, number>();
    for (const { zip, count } of await this.listings.activeZips({ state, cities: spellings })) {
      counts.set(zip, (counts.get(zip) ?? 0) + count);
    }
    const zips = [...counts]
      .map(([zip, count]) => ({ zip, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, MAX_ZIPS);
    return ok({ city, state, zips });
  }

  async sitemap(page: number) {
    const { rows, total } = await this.listings.sitemapPage(page, SITEMAP_PAGE_SIZE);
    return {
      data: rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() })),
      meta: { pages: Math.ceil(total / SITEMAP_PAGE_SIZE) },
    };
  }

  /** Gộp theo URL, vì hai cách viết một tên thành phố dẫn tới cùng một trang. */
  async sitemapAreas() {
    const areas = new Map<string, { state: string; city: string; zip: string | null; n: number }>();
    for (const { state, city, zip, count } of await this.listings.activeZips()) {
      for (const area of [null, zip]) {
        const path = areaPath(state, city, area ?? undefined);
        const known = areas.get(path);
        if (known) known.n += count;
        else areas.set(path, { state, city, zip: area, n: count });
      }
    }
    return ok(
      [...areas.values()]
        .filter((area) => area.n >= MIN_LISTINGS_TO_INDEX)
        .map(({ state, city, zip }) => ({ state, city, zip })),
    );
  }

  /** Nhà cùng thành phố: cùng loại trước, rồi giá gần nhất. */
  async similar(id: string) {
    const base = await this.listings.findSimilarBase(id);
    if (!base) throw notFound();
    const rows = await this.listings.nearPrice(id, base, SIMILAR_CANDIDATES);
    const isOtherType = (row: CardRow) => Number(row.type !== base.type);
    const priceGap = (row: CardRow) => Math.abs(row.priceUsd - base.priceUsd);
    const sorted = [...rows].sort(
      (a, b) => isOtherType(a) - isOtherType(b) || priceGap(a) - priceGap(b),
    );
    return ok(sorted.slice(0, MAX_SIMILAR).map(toCard));
  }

  async detail(id: string) {
    const [row, site] = await Promise.all([
      this.listings.findDetail(id),
      this.brokerages.findSite(),
    ]);
    if (!row) throw notFound();
    return ok(toDetail(row, site?.id));
  }

  /** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
  async managedDetail(id: string) {
    const row = await this.listings.findDetail(id);
    if (!row) throw notFound();
    const site = await this.brokerages.findSite();
    return ok({
      ...toDetail(row, site?.id),
      brokerageId: row.brokerageId,
      assignedAgent: row.agent && { id: row.agent.id, name: row.agent.displayName },
    });
  }

  async managed(query: ManagedListingQuery, user: CurrentUserData) {
    const scope = scopeOf(user);
    const where = managedWhere(scope, query);
    const removed = managedWhere(scope, query, true);
    const [counts, removedCount] = await Promise.all([
      this.listings.countManaged(where),
      this.listings.count(removed),
    ]);
    const { status, limit } = query;
    const isRemoved = status === 'removed';
    const statusCounts = {
      active: counts.get('active') ?? 0,
      pending: counts.get('pending') ?? 0,
      sold: counts.get('sold') ?? 0,
      off_market: counts.get('off_market') ?? 0,
      removed: removedCount,
    };
    const total = status
      ? statusCounts[status]
      : [...counts.values()].reduce((sum, count) => sum + count, 0);
    const { skip, meta } = pageOf(query, total);
    const rows = await this.listings.listManaged(
      isRemoved ? removed : { ...where, status },
      orderOf(query),
      skip,
      limit,
    );
    return {
      data: rows.map((row) => toManaged(row, user)),
      meta: { ...meta, statusCounts },
    };
  }

  /** Đúng những nhà đang lọc, không chia trang. */
  async exportFile(query: ListingExportQuery, user: CurrentUserData) {
    const { status } = query;
    const isRemoved = status === 'removed';
    const where = managedWhere(scopeOf(user), query, isRemoved);
    const rows = await this.listings.forExport(
      isRemoved ? where : { ...where, status },
      orderOf(query),
      MAX_EXPORT_HOMES,
    );
    return tableFile(
      'homes',
      query.format,
      listingsTable(rows, (row) => seesInterest(row, user)),
    );
  }

  /** Agent chỉ đứng tên nhà của mình. ADMIN không đọc được tin của khách nên không đứng tên nhà. */
  async ownerOf(agentId: string | undefined, user: CurrentUserData): Promise<HomeOwner> {
    const isSelf = agentId === undefined || agentId === user.id;
    if (user.role === 'ADMIN') {
      if (agentId === undefined) throw invalidAssignee();
    } else if (isSelf) {
      return { agentId: user.id, brokerageId: user.brokerageId };
    } else if (user.role !== 'BROKER_ADMIN') {
      throw forbiddenError();
    }
    const person = await this.brokerages.assignee(agentId, user);
    return { agentId: person.id, brokerageId: person.brokerageId };
  }

  /** Người gọi các hàm `…One` tự làm mới trang công khai một lần khi xong. */
  async createOne(
    input: Omit<CreateListingInput, 'agentId'>,
    owner: HomeOwner,
    user: CurrentUserData,
    ip: string,
  ) {
    const { latitude, longitude } = input;
    const point =
      latitude !== undefined && longitude !== undefined
        ? { latitude, longitude }
        : await this.locate(input);
    const created = await this.listings.create({ ...input, ...point }, owner);
    await this.audit.record({
      actorId: user.id,
      brokerageId: owner.brokerageId,
      action: 'listing.create',
      entity: 'listing',
      entityId: created.id,
      ip,
    });
    return created;
  }

  async create({ agentId, ...input }: CreateListingInput, user: CurrentUserData, ip: string) {
    const created = await this.createOne(input, await this.ownerOf(agentId, user), user, ip);
    await this.webCache.refresh(['listings']);
    return ok(created);
  }

  async updateOne(id: string, input: UpdateListingInput, user: CurrentUserData, ip: string) {
    const point = await this.movedPoint(id, input);
    const updated = await this.listings.update(id, { ...input, ...point });
    const changes = changesOf(updated.before, input);
    // Bấm lưu mà không đổi gì thì không có gì để ghi.
    if (changes.length > 0) {
      await this.audit.record({
        actorId: user.id,
        brokerageId: updated.brokerageId,
        action: 'listing.update',
        entity: 'listing',
        entityId: id,
        ip,
        meta: { changes },
      });
    }
    if (changes.some(({ field }) => field === 'priceUsd' || field === 'status')) {
      await this.live.changedFor((onlineIds) => this.listings.saversOf(id, onlineIds));
    }
    return { id: updated.id };
  }

  async update(id: string, input: UpdateListingInput, user: CurrentUserData, ip: string) {
    const updated = await this.updateOne(id, input, user, ip);
    await this.webCache.refresh(['listings']);
    return ok(updated);
  }

  async assignOne(id: string, person: AssigneeRow, user: CurrentUserData, ip: string) {
    const assigned = await this.listings.assign(id, person);
    if (!assigned) throw invalidAssignee();
    const { from } = assigned;
    if (from?.id === person.id) return;
    await this.audit.record({
      actorId: user.id,
      brokerageId: person.brokerageId,
      action: 'listing.assign',
      entity: 'listing',
      entityId: id,
      ip,
      meta: { changes: [{ field: 'agent', from: from?.displayName ?? null, to: person.name }] },
    });
  }

  async assign(id: string, agentId: string, user: CurrentUserData, ip: string): Promise<void> {
    await this.assignOne(id, await this.brokerages.assignee(agentId, user), user, ip);
    await this.webCache.refresh(['listings']);
  }

  async removeOne(id: string, user: CurrentUserData, ip: string): Promise<void> {
    const removed = await this.listings.softDelete(id);
    await this.audit.record({
      actorId: user.id,
      brokerageId: removed.brokerageId,
      action: 'listing.delete',
      entity: 'listing',
      entityId: id,
      ip,
    });
  }

  async remove(id: string, user: CurrentUserData, ip: string): Promise<void> {
    await this.removeOne(id, user, ip);
    await this.webCache.refresh(['listings']);
  }

  /** Về trạng thái ngừng bán, để nhà không tự hiện lại khi chưa ai xem giá và thông tin cũ. */
  async restore(id: string, user: CurrentUserData, ip: string): Promise<void> {
    const { brokerageId } = await this.listings.update(id, {
      deletedAt: null,
      status: 'off_market',
    });
    await this.audit.record({
      actorId: user.id,
      brokerageId,
      action: 'listing.restore',
      entity: 'listing',
      entityId: id,
      ip,
    });
    await this.webCache.refresh(['listings']);
  }

  /** Địa chỉ đổi mà không kèm toạ độ thì tìm lại, để nhà không nằm sai chỗ trên bản đồ. */
  private async movedPoint(id: string, input: UpdateListingInput): Promise<GeoPoint | null> {
    if (input.latitude !== undefined) return null;
    if (ADDRESS_FIELDS.every((field) => input[field] === undefined)) return null;
    const current = await this.listings.findAddress(id);
    if (!current) throw notFound();
    const isSame = ADDRESS_FIELDS.every(
      (field) => input[field] === undefined || input[field] === current[field],
    );
    if (isSame) return null;
    return this.locate({
      addressLine: input.addressLine ?? current.addressLine,
      city: input.city ?? current.city,
      state: input.state ?? current.state,
      postalCode: input.postalCode ?? current.postalCode,
    });
  }

  private async locate(address: PostalAddress): Promise<GeoPoint> {
    const point = await this.geocoding.locate(address);
    if (!point) {
      throw new AppError(
        ERROR_CODES.ADDRESS_NOT_LOCATED,
        'We could not place this address on the map. Send latitude and longitude.',
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return point;
  }
}
