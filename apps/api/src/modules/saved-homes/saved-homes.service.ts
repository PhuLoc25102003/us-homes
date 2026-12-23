import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, visitChecksSchema, type Visit } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import { toCard } from '../listings/listings.service';
import { SavedHomesRepository } from './saved-homes.repository';

export const SAVED_HOME_LIMIT = 500;

const notSaved = () =>
  new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Home not saved', HttpStatus.NOT_FOUND);

@Injectable()
export class SavedHomesService {
  constructor(private readonly saved: SavedHomesRepository) {}

  async list(userId: string) {
    const rows = await this.saved.list(userId);
    return ok(
      rows.map(({ listing, note, rating, checks }) => ({
        ...toCard(listing),
        note,
        rating,
        checks: visitChecksSchema.parse(checks),
      })),
    );
  }

  async add(userId: string, listingId: string): Promise<void> {
    if ((await this.saved.count(userId)) >= SAVED_HOME_LIMIT) {
      throw new AppError(
        ERROR_CODES.SAVED_HOME_LIMIT,
        `You can save up to ${SAVED_HOME_LIMIT} homes`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    if (!(await this.saved.add(userId, listingId))) {
      throw new AppError(ERROR_CODES.LISTING_NOT_FOUND, 'Listing not found', HttpStatus.NOT_FOUND);
    }
  }

  async setNote(userId: string, listingId: string, note: string): Promise<void> {
    if (!(await this.saved.setNote(userId, listingId, note))) throw notSaved();
  }

  async setVisit(userId: string, listingId: string, visit: Visit): Promise<void> {
    if (!(await this.saved.setVisit(userId, listingId, visit))) throw notSaved();
  }

  remove(userId: string, listingId: string): Promise<void> {
    return this.saved.remove(userId, listingId);
  }
}
