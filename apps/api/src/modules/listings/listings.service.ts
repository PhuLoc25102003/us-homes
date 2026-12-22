import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  type CreateListingInput,
  type ListingCard,
  type ListingDetail,
  type ListingMapQuery,
  type ListingSearch,
  type UpdateListingInput,
} from '@homes/shared';
import { cursorPage, ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { type CardRow, type DetailRow, ListingsRepository } from './listings.repository';

export function toCard(row: CardRow): ListingCard {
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
    coverPhotoUrl: row.photos[0]?.url ?? null,
    listedAt: row.listedAt.toISOString(),
  };
}

function toDetail(row: DetailRow): ListingDetail {
  return {
    ...toCard(row),
    description: row.description,
    lotSqft: row.lotSqft,
    yearBuilt: row.yearBuilt,
    hoaMonthlyUsd: row.hoaMonthlyUsd,
    propertyTaxYearlyUsd: row.propertyTaxYearlyUsd,
    photos: row.photos,
    attribution: {
      source: row.source,
      listingBrokerage: row.listingBrokerageName,
      updatedAt: row.updatedAt.toISOString(),
    },
    agent: row.agent,
  };
}

function notFound(): AppError {
  return new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
}

/** Số thành phố tối đa ở phần "Theo khu vực" của trang chủ. */
const MAX_AREAS = 6;

@Injectable()
export class ListingsService {
  constructor(
    private readonly listings: ListingsRepository,
    private readonly audit: AuditService,
  ) {}

  async search({ cursor, limit, ...filters }: ListingSearch) {
    const rows = await this.listings.search(filters, limit, cursor);
    const page = cursorPage(rows, limit, (last) => ({
      id: last.id,
      v: filters.sort === 'newest' ? last.listedAt.toISOString() : last.priceUsd,
    }));
    return { data: page.data.map(toCard), meta: page.meta };
  }

  async inBbox(query: ListingMapQuery) {
    return ok((await this.listings.inBbox(query)).map(toCard));
  }

  async featured() {
    const row = await this.listings.findFeatured();
    if (!row) return ok(null);
    const urlOf = (light: 'day' | 'night') =>
      row.photos.find((photo) => photo.light === light)?.url;
    const day = urlOf('day');
    const night = urlOf('night');
    return ok({ home: toCard(row), photos: day && night ? { day, night } : null });
  }

  async areas() {
    const { areas, totalHomes } = await this.listings.activeAreas(MAX_AREAS);
    return { data: areas, meta: { totalHomes } };
  }

  async detail(id: string) {
    const row = await this.listings.findDetail(id);
    if (!row) throw notFound();
    return ok(toDetail(row));
  }

  create(input: CreateListingInput, user: CurrentUserData) {
    return this.listings
      .create(input, { agentId: user.id, brokerageId: user.brokerageId })
      .then(ok);
  }

  async update(id: string, input: UpdateListingInput, user: CurrentUserData) {
    const updated = await this.listings.update(id, input);
    await this.audit.record({
      actorId: user.id,
      brokerageId: updated.brokerageId,
      action: 'listing.update',
      entity: 'listing',
      entityId: id,
      meta: { fields: Object.keys(input) },
    });
    return ok({ id: updated.id });
  }

  async remove(id: string, user: CurrentUserData, ip: string): Promise<void> {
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
}
