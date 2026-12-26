import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron, CronExpression } from '@nestjs/schedule';
import { threadState } from '@homes/shared';
import type {
  AskedHome,
  ClientThread,
  ClientTurn,
  CursorPagination,
  InboxQuery,
  InboxSearch,
  LastTurn,
  Thread,
  ThreadChanges,
  Turn,
} from '@homes/shared';
import { cursorPage, newestPage, ok } from '../../common/base/pagination';
import { dayOf } from '../../common/base/weeks';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import type { Env } from '../../config/env';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { toCard } from '../listings/listings.service';
import { HomeSetsRepository } from './home-sets.repository';
import { leadNotFound, workScopeOf } from './lead-access';
import { toTour, type ClientKey, type LeadScope } from './leads.repository';
import { ThreadsRepository } from './threads.repository';

type ThreadRow = Awaited<ReturnType<ThreadsRepository['list']>>[number];
type ClientThreadRow = Awaited<ReturnType<ThreadsRepository['listForClient']>>[number];
type TurnRow = Awaited<ReturnType<ThreadsRepository['turns']>>[number];
type LatestRow = Pick<ThreadRow['leads'][number], 'message' | 'createdAt' | 'replies' | 'homeSets'>;

const toAskedHome = ({
  deletedAt,
  photos,
  ...listing
}: ThreadRow['leads'][number]['listing']): AskedHome => ({
  ...listing,
  coverPhotoUrl: photos[0]?.url ?? null,
  isRemoved: deletedAt !== null,
});

/** Việc gần nhất trong mọi tin của cuộc trò chuyện. */
function lastTurnOf(leads: LatestRow[]): LastTurn {
  const turns = leads.flatMap(({ message, createdAt, replies: [reply], homeSets: [set] }) => [
    { at: createdAt, fromClient: true, message, homes: null },
    ...(reply
      ? [{ at: reply.createdAt, fromClient: reply.fromClient, message: reply.message, homes: null }]
      : []),
    ...(set
      ? [{ at: set.createdAt, fromClient: false, message: '', homes: set._count.homes }]
      : []),
  ]);
  const { at: _at, ...last } = turns.reduce((a, b) => (b.at > a.at ? b : a));
  return last;
}

/**
 * Fair Housing: ảnh có thể lộ chủng tộc, tuổi tác, nên agent chỉ thấy sau khi công ty đã trả lời. Khách tắt
 * được, và khách vãng lai không bao giờ có ảnh dù email trùng một tài khoản.
 */
function photoOf({ user, leads }: ThreadRow): string | null {
  const isAnswered = leads.some(({ _count }) => _count.replies > 0);
  return user && !user.deletedAt && user.sharesPhoto && isAnswered ? user.image : null;
}

function toThread(
  row: ThreadRow,
  sharing: { threadId: string | null; phone: string | null; name: string }[],
): Thread {
  const { id, lastAt, user, leads, hasNews, reads } = row;
  const [newest] = leads;
  if (!newest) throw new Error(`Thread ${id} has no leads`);
  const phones = new Set(leads.map(({ phone }) => phone).filter((phone) => phone !== null));
  const samePhone = new Map(
    sharing.flatMap(({ threadId, phone, name }) =>
      threadId && threadId !== id && phone && phones.has(phone) ? [[threadId, name]] : [],
    ),
  );
  return {
    id,
    name: newest.name,
    hasAccount: user !== null,
    photoUrl: photoOf(row),
    ...threadState(leads.map(({ status, remindOn }) => ({ status, remindOn: dayOf(remindOn) }))),
    agent: newest.assignee && { id: newest.assignee.id, name: newest.assignee.displayName },
    lastAt: lastAt.toISOString(),
    last: lastTurnOf(leads),
    isUnread: reads.length === 0 && (hasNews || leads.some(({ status }) => status === 'new')),
    leads: leads.map((lead) => ({
      id: lead.id,
      email: lead.email,
      phone: lead.phone,
      contactConsent: lead.contactConsent,
      tourDate: dayOf(lead.tourDate),
      tourPart: lead.tourPart,
      tour: toTour(lead),
      createdAt: lead.createdAt.toISOString(),
      status: lead.status,
      outcome: lead.outcome,
      note: lead.note,
      remindOn: dayOf(lead.remindOn),
      listing: toAskedHome(lead.listing),
    })),
    samePhone: [...samePhone].map(([threadId, name]) => ({ id: threadId, name })),
  };
}

function toClientThread({ id, lastAt, leads }: ClientThreadRow): ClientThread {
  const [newest] = leads;
  if (!newest) throw new Error(`Thread ${id} has no leads`);
  const { assignee, brokerage } = newest;
  // Có trang công khai, hoặc đã liên hệ thì khách biết tên rồi.
  const isKnown =
    assignee?.agentProfile?.isPublished ||
    leads.some(
      ({ _count, homeSets, tourStartsAt }) =>
        _count.replies > 0 || homeSets.length > 0 || tourStartsAt,
    );
  return {
    id,
    agentName: isKnown ? (assignee?.displayName ?? null) : null,
    brokerageName: brokerage?.name ?? null,
    lastAt: lastAt.toISOString(),
    last: lastTurnOf(leads),
    leads: leads.map((lead) => ({
      id: lead.id,
      listing: toAskedHome(lead.listing),
      tourDate: dayOf(lead.tourDate),
      tourPart: lead.tourPart,
      tour: toTour(lead),
      createdAt: lead.createdAt.toISOString(),
    })),
  };
}

function toTurn(row: TurnRow): Turn {
  const { id, message } = row;
  const base = { id, message, createdAt: row.createdAt.toISOString() };
  if (row.kind === 'asked') {
    return {
      ...base,
      kind: row.kind,
      leadId: id,
      listing: toAskedHome(row.listing),
      tourDate: dayOf(row.tourDate),
      tourPart: row.tourPart,
      isUnverified: row.senderId === null && Boolean(row.thread?.userId),
    };
  }
  if (row.kind === 'said') {
    return {
      ...base,
      kind: row.kind,
      leadId: row.leadId,
      fromClient: row.fromClient,
      senderName: row.fromClient ? null : (row.sender?.displayName ?? null),
      isMailFailed: row.mail === 'failed',
    };
  }
  return {
    ...base,
    kind: row.kind,
    leadId: row.leadId,
    senderName: row.lead.assignee?.displayName ?? null,
    openedAt: row.openedAt?.toISOString() ?? null,
    homes: row.homes.map(({ opinion, listing }) => ({
      ...toCard(listing),
      isRemoved: listing.deletedAt !== null,
      opinion,
    })),
  };
}

/** Bỏ những gì chỉ công ty được biết. Nhà đã gỡ thì khách không còn trang để mở. */
function toClientTurn(row: TurnRow): ClientTurn {
  const turn = toTurn(row);
  if (turn.kind === 'asked') {
    const { isUnverified: _isUnverified, ...asked } = turn;
    return asked;
  }
  if (turn.kind === 'said') {
    const { isMailFailed: _isMailFailed, ...said } = turn;
    return said;
  }
  const { openedAt: _openedAt, homes, ...sent } = turn;
  return {
    ...sent,
    homes: homes
      .filter(({ isRemoved }) => !isRemoved)
      .map(({ isRemoved: _isRemoved, ...home }) => home),
  };
}

const byLastAt = ({ id, lastAt }: { id: string; lastAt: Date }) => ({
  t: lastAt.toISOString(),
  id,
});

/** Hộp thư kiểu trò chuyện: một khách một cuộc, dù họ hỏi bao nhiêu căn. */
@Injectable()
export class ThreadsService {
  private readonly logger = new Logger(ThreadsService.name);

  constructor(
    private readonly threads: ThreadsRepository,
    private readonly homeSets: HomeSetsRepository,
    private readonly audit: AuditService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  async list(query: InboxQuery & Partial<InboxSearch>, user: CurrentUserData, ip: string) {
    const scope = workScopeOf(user);
    const page = cursorPage(await this.threads.list(scope, user.id, query), query.limit, byLastAt);
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.list',
      entity: 'lead',
      ip,
      meta: { count: page.data.length },
    });
    return { ...page, data: await this.present(page.data, scope) };
  }

  async one(id: string, user: CurrentUserData, ip: string) {
    const scope = workScopeOf(user);
    const row = await this.threads.find(id, scope, user.id);
    if (!row) throw leadNotFound();
    await this.audit.record({
      actorId: user.id,
      brokerageId: user.brokerageId,
      action: 'lead.view',
      entity: 'lead',
      entityId: row.leads[0]?.id ?? id,
      ip,
    });
    const [thread] = await this.present([row], scope);
    return ok(thread!);
  }

  /** Không ghi nhật ký: chỉ có phần đổi được của cuộc đang mở, không có thông tin liên hệ. */
  async changes(id: string, user: CurrentUserData) {
    const row = await this.threads.find(id, workScopeOf(user), user.id);
    if (!row) throw leadNotFound();
    const { hasAccount, photoUrl, status, remindOn, lastAt, last, isUnread, leads } = toThread(
      row,
      [],
    );
    return ok({
      id: row.id,
      hasAccount,
      photoUrl,
      status,
      remindOn,
      lastAt,
      last,
      isUnread,
      leads: leads.map(({ id, tourDate, tourPart, tour, status, outcome, remindOn }) => ({
        id,
        tourDate,
        tourPart,
        tour,
        status,
        outcome,
        remindOn,
      })),
    } satisfies ThreadChanges);
  }

  /** Người gọi đang nhìn cuộc này. Việc xem khách đã ghi nhật ký lúc mở danh sách. */
  async markRead(id: string, user: CurrentUserData): Promise<void> {
    if (!(await this.threads.markRead(id, workScopeOf(user), user.id))) throw leadNotFound();
  }

  /** Dòng thời gian của một cuộc đã mở từ danh sách, nơi đã ghi nhật ký. */
  async turns(threadId: string, query: CursorPagination, user: CurrentUserData) {
    const scope = workScopeOf(user);
    const rows = await this.threads.turns({ AND: [scope], threadId }, query);
    // Cuộc nào cũng có ít nhất một tin, nên trang đầu trống nghĩa là không được xem.
    if (rows.length === 0 && !query.cursor) throw leadNotFound();
    const page = newestPage(rows, query.limit);
    return { ...page, data: page.data.map(toTurn) };
  }

  async listForClient(client: ClientKey, query: CursorPagination) {
    const mine = await this.threads.sentBy(client);
    const page = cursorPage(await this.threads.listForClient(mine, query), query.limit, byLastAt);
    return { ...page, data: page.data.map(toClientThread) };
  }

  async oneForClient(id: string, client: ClientKey) {
    const row = await this.threads.findForClient(id, await this.threads.sentBy(client));
    if (!row) throw leadNotFound();
    return ok(toClientThread(row));
  }

  async turnsForClient(threadId: string, client: ClientKey, query: CursorPagination) {
    const mine = await this.threads.sentBy(client);
    const rows = await this.threads.turns({ AND: [mine], threadId }, query);
    if (rows.length === 0 && !query.cursor) throw leadNotFound();
    const page = newestPage(rows, query.limit);
    return { ...page, data: page.data.map(toClientTurn) };
  }

  /** Khách đang nhìn cuộc này: lời đã có thì không cần gửi mail nữa, nhà đã gửi thì tính là đã xem. */
  async markSeen(threadId: string, client: ClientKey): Promise<void> {
    const mine = await this.threads.sentBy(client);
    if (!(await this.threads.markSeen(threadId, mine))) throw leadNotFound();
    await this.homeSets.markOpenedIn(threadId, mine);
  }

  @Cron(CronExpression.EVERY_MINUTE, { waitForCompletion: true })
  async tidy(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    try {
      const count = await this.threads.tidy();
      if (count > 0) this.logger.log(`Đã xếp ${count} tin vào cuộc trò chuyện`);
    } catch (error) {
      this.logger.error('Không xếp được tin vào cuộc trò chuyện', error);
    }
  }

  private async present(rows: ThreadRow[], scope: LeadScope): Promise<Thread[]> {
    const phones = rows.flatMap(({ leads }) => leads.map(({ phone }) => phone));
    const sharing = await this.threads.sharingPhones(scope, [
      ...new Set(phones.filter((phone) => phone !== null)),
    ]);
    return rows.map((row) => toThread(row, sharing));
  }
}
