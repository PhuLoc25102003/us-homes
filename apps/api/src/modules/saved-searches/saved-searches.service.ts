import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, savedSearchFiltersSchema, type SavedSearchFilters } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { AppError } from '../../common/errors/app-error';
import { SavedSearchesRepository } from './saved-searches.repository';

/** Mỗi tìm kiếm cần một lần đếm nhà mới khi mở danh sách, nên giữ số nhỏ. */
export const SAVED_SEARCH_LIMIT = 20;

/** Schema trả khoá theo thứ tự cố định, nên cùng bộ lọc luôn ra cùng một chuỗi. */
const toFilterKey = (filters: SavedSearchFilters) =>
  JSON.stringify({ ...filters, city: filters.city?.toLowerCase() });

@Injectable()
export class SavedSearchesService {
  constructor(private readonly savedSearches: SavedSearchesRepository) {}

  async list(userId: string) {
    const rows = await this.savedSearches.list(userId);
    return ok(
      await Promise.all(
        rows.map(async ({ id, filters: stored, lastViewedAt }) => {
          const filters = savedSearchFiltersSchema.parse(stored);
          return {
            id,
            filters,
            newCount: await this.savedSearches.countNewHomes(filters, lastViewedAt),
          };
        }),
      ),
    );
  }

  async create(userId: string, filters: SavedSearchFilters) {
    const filterKey = toFilterKey(filters);
    const existing = await this.savedSearches.find(userId, filterKey);
    if (existing) return ok(existing);
    if ((await this.savedSearches.count(userId)) >= SAVED_SEARCH_LIMIT) {
      throw new AppError(
        ERROR_CODES.SAVED_SEARCH_LIMIT,
        `You can save up to ${SAVED_SEARCH_LIMIT} searches`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    return ok(await this.savedSearches.create(userId, filters, filterKey));
  }

  markViewed(userId: string, id: string): Promise<void> {
    return this.savedSearches.markViewed(userId, id);
  }

  remove(userId: string, id: string): Promise<void> {
    return this.savedSearches.remove(userId, id);
  }
}
