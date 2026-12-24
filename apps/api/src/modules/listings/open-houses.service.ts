import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  MAX_OPEN_HOUSE_DAYS,
  MAX_OPEN_HOUSES,
  timeZoneSchema,
  type CreateOpenHouseInput,
  type OpenHouse,
} from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { LiveService } from '../../infrastructure/live/live.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { ListingsRepository } from './listings.repository';
import { toInstants } from './open-house-times';
import { type OpenHouseRow, OpenHousesRepository } from './open-houses.repository';

export const toOpenHouse = ({ id, startsAt, endsAt, timeZone }: OpenHouseRow): OpenHouse => ({
  id,
  startsAt: startsAt.toISOString(),
  endsAt: endsAt.toISOString(),
  timeZone: timeZoneSchema.parse(timeZone),
});

/** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
@Injectable()
export class OpenHousesService {
  constructor(
    private readonly openHouses: OpenHousesRepository,
    private readonly listings: ListingsRepository,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
    private readonly live: LiveService,
  ) {}

  async list(listingId: string) {
    return ok((await this.openHouses.upcoming(listingId)).map(toOpenHouse));
  }

  async add(listingId: string, input: CreateOpenHouseInput, user: CurrentUserData, ip: string) {
    const times = toInstants(input);
    const now = Date.now();
    if (
      times.startsAt.getTime() <= now ||
      times.startsAt.getTime() > now + MAX_OPEN_HOUSE_DAYS * 86_400_000
    ) {
      throw new AppError(
        ERROR_CODES.OPEN_HOUSE_DATE,
        `Choose a time in the next ${MAX_OPEN_HOUSE_DAYS} days`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    const row = await this.openHouses.add(listingId, times, MAX_OPEN_HOUSES);
    if (!row) {
      throw new AppError(
        ERROR_CODES.OPEN_HOUSE_LIMIT,
        `A home can have up to ${MAX_OPEN_HOUSES} open houses`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    await this.record('listing.open-house.add', listingId, user, ip, {
      openHouseId: row.id,
      startsAt: row.startsAt.toISOString(),
    });
    await this.webCache.refresh(['listings']);
    await this.live.changedFor((onlineIds) => this.listings.saversOf(listingId, onlineIds));
    return ok(toOpenHouse(row));
  }

  async remove(listingId: string, id: string, user: CurrentUserData, ip: string): Promise<void> {
    if (!(await this.openHouses.remove(listingId, id))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Open house not found', HttpStatus.NOT_FOUND);
    }
    await this.record('listing.open-house.remove', listingId, user, ip, { openHouseId: id });
    await this.webCache.refresh(['listings']);
  }

  private async record(
    action: 'listing.open-house.add' | 'listing.open-house.remove',
    listingId: string,
    user: CurrentUserData,
    ip: string,
    meta: { openHouseId: string; startsAt?: string },
  ) {
    await this.audit.record({
      actorId: user.id,
      brokerageId: await this.listings.findBrokerageId(listingId),
      action,
      entity: 'listing',
      entityId: listingId,
      ip,
      meta,
    });
  }
}
