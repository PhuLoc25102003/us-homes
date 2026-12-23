import { HttpStatus, Injectable } from '@nestjs/common';
import {
  ERROR_CODES,
  MAX_CSV_HOMES,
  type BulkListingsInput,
  type ImportListingsInput,
  type ImportResult,
} from '@homes/shared';
import pLimit from 'p-limit';
import { canManageListing } from '../../common/auth/can-manage-listing';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError, forbiddenError } from '../../common/errors/app-error';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { BrokeragesService, invalidAssignee } from '../brokerages/brokerages.service';
import { type CsvHome, readListingsCsv } from './listings-csv';
import { ListingsRepository } from './listings.repository';
import { type HomeOwner, ListingsService, notFound } from './listings.service';

/** Mỗi nhà phải hỏi địa chỉ ở một dịch vụ ngoài, chờ tối đa 8 giây. */
const IMPORT_SIZE = 10;
const IMPORT_AT_ONCE = 5;

const addressKey = ({ addressLine, postalCode }: { addressLine: string; postalCode: string }) =>
  `${addressLine
    .toLowerCase()
    .replace(/[\s.,#]+/g, ' ')
    .trim()}|${postalCode}`;

/** Làm một việc cho nhiều nhà: sửa hàng loạt, thêm bằng CSV. */
@Injectable()
export class ListingBatchesService {
  constructor(
    private readonly homes: ListingsService,
    private readonly listings: ListingsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly webCache: WebCacheService,
  ) {}

  /** Kiểm tra quyền của mọi nhà trước khi đổi nhà đầu tiên. */
  async change(input: BulkListingsInput, user: CurrentUserData, ip: string): Promise<void> {
    const { ids } = input;
    const owners = await this.listings.findOwners(ids);
    if (owners.length !== ids.length) throw notFound();
    if (!owners.every((owner) => canManageListing(owner, user))) throw forbiddenError();
    const apply = await this.changeOf(input, owners, user, ip);
    for (const id of ids) await apply(id);
    await this.webCache.refresh(['listings']);
  }

  private async changeOf(
    input: BulkListingsInput,
    owners: { brokerageId: string | null }[],
    user: CurrentUserData,
    ip: string,
  ): Promise<(id: string) => Promise<unknown>> {
    switch (input.action) {
      case 'status':
        return (id) => this.homes.updateOne(id, { status: input.status }, user, ip);
      case 'remove':
        return (id) => this.homes.removeOne(id, user, ip);
      case 'agent': {
        // Như `PUT /listings/:id/agent`: agent không tự chuyển nhà cho người khác.
        if (user.role === 'AGENT') throw forbiddenError();
        const person = await this.brokerages.assignee(input.agentId, user);
        const isOther = ({ brokerageId }: { brokerageId: string | null }) =>
          brokerageId !== null && brokerageId !== person.brokerageId;
        if (owners.some(isOther)) throw invalidAssignee();
        return (id) => this.homes.assignOne(id, person, user, ip);
      }
    }
  }

  async import({ csv, agentId, start }: ImportListingsInput, user: CurrentUserData, ip: string) {
    const owner = await this.homes.ownerOf(agentId, user);
    const homes = readListingsCsv(csv);
    if (!homes || homes.length === 0 || homes.length > MAX_CSV_HOMES) {
      throw new AppError(
        ERROR_CODES.CSV_INVALID,
        `Send a CSV file with the template columns and 1 to ${MAX_CSV_HOMES} homes`,
        HttpStatus.BAD_REQUEST,
      );
    }
    const total = homes.length;
    const checked = await this.markDuplicates(homes, owner);
    if (start === undefined) {
      return ok<ImportResult>({ total, created: 0, skipped: skippedOf(checked), next: null });
    }
    const end = start + IMPORT_SIZE;
    const limit = pLimit(IMPORT_AT_ONCE);
    const done = await Promise.all(
      checked.slice(start, end).map((home) => limit(() => this.importOne(home, owner, user, ip))),
    );
    const skipped = skippedOf(done);
    const created = done.length - skipped.length;
    if (created > 0) await this.webCache.refresh(['listings']);
    return ok<ImportResult>({ total, created, skipped, next: end < total ? end : null });
  }

  /** Nhà đã có, hoặc lặp lại trong file, thì bỏ qua: đưa lên cùng một file hai lần không sinh nhà trùng. */
  private async markDuplicates(homes: CsvHome[], owner: HomeOwner): Promise<CsvHome[]> {
    const zips = new Set(homes.flatMap(({ input }) => (input ? [input.postalCode] : [])));
    const existing = await this.listings.findAddresses(owner, [...zips]);
    const seen = new Set(existing.map(addressKey));
    return homes.map((home) => {
      if (!home.input) return home;
      const key = addressKey(home.input);
      if (seen.has(key)) return { ...home, problems: ['duplicate' as const] };
      seen.add(key);
      return home;
    });
  }

  private async importOne(
    home: CsvHome,
    owner: HomeOwner,
    user: CurrentUserData,
    ip: string,
  ): Promise<CsvHome> {
    if (!home.input || home.problems.length > 0) return home;
    try {
      await this.homes.createOne(home.input, owner, user, ip);
      return home;
    } catch (error) {
      if (error instanceof AppError && error.code === ERROR_CODES.ADDRESS_NOT_LOCATED) {
        return { ...home, problems: ['location'] };
      }
      throw error;
    }
  }
}

const skippedOf = (homes: CsvHome[]) =>
  homes
    .filter(({ problems }) => problems.length > 0)
    .map(({ row, address, problems }) => ({ row, address, problems }));
