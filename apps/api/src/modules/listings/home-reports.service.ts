import { createHash, randomBytes } from 'node:crypto';
import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import { lastWeeks, usToday } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { HomeReportsRepository } from './home-reports.repository';
import { ListingsRepository } from './listings.repository';
import { ListingsService } from './listings.service';

const WEEKS = 12;
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Trang theo dõi cho chủ nhà. Quyền trên căn nhà do `OwnershipGuard` kiểm tra trước. */
@Injectable()
export class HomeReportsService {
  constructor(
    private readonly reports: HomeReportsRepository,
    private readonly listings: ListingsService,
    private readonly listingRows: ListingsRepository,
    private readonly audit: AuditService,
  ) {}

  async link(listingId: string) {
    const link = await this.reports.findLink(listingId);
    return ok(link && { createdAt: link.createdAt.toISOString() });
  }

  async share(listingId: string, user: CurrentUserData, ip: string) {
    const token = randomBytes(32).toString('base64url');
    await this.reports.saveLink(listingId, hashToken(token));
    await this.record('listing.report.share', listingId, user, ip);
    return ok({ token });
  }

  async stop(listingId: string, user: CurrentUserData, ip: string): Promise<void> {
    if (!(await this.reports.removeLink(listingId))) return;
    await this.record('listing.report.stop', listingId, user, ip);
  }

  async open(token: string) {
    const listingId = await this.reports.findListingId(hashToken(token));
    if (!listingId) {
      throw new AppError(
        ERROR_CODES.LINK_INVALID,
        'This link no longer works',
        HttpStatus.BAD_REQUEST,
      );
    }
    const starts = lastWeeks(WEEKS);
    const [{ data: home }, interest] = await Promise.all([
      this.listings.detail(listingId),
      this.reports.interest(listingId, new Date(starts[0]!), usToday()),
    ]);
    return ok({
      home,
      savedCount: interest.saved,
      messageCount: interest.messages,
      tourCount: interest.tours,
      weeks: starts.map((start) => ({
        start,
        saved: interest.savedByWeek.get(start) ?? 0,
        messages: interest.messagesByWeek.get(start) ?? 0,
      })),
      tours: {
        count: interest.upcomingCount,
        next: interest.next.flatMap(({ tourDate, tourPart }) =>
          tourDate ? [{ date: tourDate.toISOString().slice(0, 10), part: tourPart }] : [],
        ),
      },
    });
  }

  private async record(
    action: 'listing.report.share' | 'listing.report.stop',
    listingId: string,
    user: CurrentUserData,
    ip: string,
  ) {
    await this.audit.record({
      actorId: user.id,
      brokerageId: await this.listingRows.findBrokerageId(listingId),
      action,
      entity: 'listing',
      entityId: listingId,
      ip,
    });
  }
}
