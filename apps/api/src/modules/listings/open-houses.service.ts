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
import { AppError } from '../../common/errors/app-error';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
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
    private readonly webCache: WebCacheService,
  ) {}

  async list(listingId: string) {
    return ok((await this.openHouses.upcoming(listingId)).map(toOpenHouse));
  }

  async add(listingId: string, input: CreateOpenHouseInput) {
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
    await this.webCache.refresh(['listings']);
    return ok(toOpenHouse(row));
  }

  async remove(listingId: string, id: string): Promise<void> {
    if (!(await this.openHouses.remove(listingId, id))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Open house not found', HttpStatus.NOT_FOUND);
    }
    await this.webCache.refresh(['listings']);
  }
}
