import type { Prisma } from '../../generated/prisma/client';

type Db = Prisma.TransactionClient;

/** Người đang lo khách. Cuộc trò chuyện không bao giờ gồm tin của hai người. */
interface Owner {
  assignedAgentId: string | null;
  brokerageId: string | null;
}

/** Những gì để nhận ra một khách. */
interface ClientKeys {
  userId: string | null;
  email: string | null;
  phone: string | null;
  name: string;
}

/** Tài khoản và email đã xác minh của người gửi. */
const SENDER = { select: { id: true, email: true, emailVerified: true } } as const;

/**
 * Hai tin của cùng một khách tới cùng lúc thì vẫn chỉ có một cuộc trò chuyện. Khoá theo người phụ trách,
 * tự mở khi giao dịch xong.
 */
async function lockOwner(db: Db, { assignedAgentId, brokerageId }: Owner): Promise<void> {
  const key = `thread:${brokerageId ?? ''}:${assignedAgentId ?? ''}`;
  await db.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${key}))`;
}

/**
 * Cuộc trò chuyện có sẵn của khách này. Cùng tài khoản là chắc nhất, rồi tới cùng email. Số điện thoại
 * hay dùng chung trong nhà nên không đủ, trừ khách nhân viên tự nhập chỉ có số: khi đó phải trùng cả tên.
 */
async function findMatch(db: Db, owner: Owner, keys: ClientKeys, exceptId?: string) {
  // Chưa công ty nào nhận thì chưa có ai đọc, và mỗi tin sẽ theo căn nhà của nó.
  if (!owner.assignedAgentId && !owner.brokerageId) return null;
  const { userId, email, phone, name } = keys;
  const first = (where: Prisma.ClientThreadWhereInput) =>
    db.clientThread.findFirst({
      where: { AND: [where], id: { not: exceptId }, leads: { some: { ...owner } } },
      orderBy: { createdAt: 'asc' },
    });
  if (userId) {
    return (await first({ userId })) ?? (email ? await first({ userId: null, email }) : null);
  }
  if (email) return first({ email });
  if (!phone) return null;
  return first({
    userId: null,
    email: null,
    leads: { some: { phone, name: { equals: name, mode: 'insensitive' } } },
  });
}

/** Xếp một tin vào cuộc trò chuyện của khách đó với người đang lo, chưa có thì mở cuộc mới. */
export async function placeLead(db: Db, id: string): Promise<void> {
  const lead = await db.lead.findUniqueOrThrow({
    where: { id },
    select: {
      assignedAgentId: true,
      brokerageId: true,
      name: true,
      email: true,
      phone: true,
      createdAt: true,
      status: true,
      tourRepliedAt: true,
      sender: SENDER,
      replies: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
      homeSets: { orderBy: { createdAt: 'desc' }, take: 1, select: { createdAt: true } },
    },
  });
  const { assignedAgentId, brokerageId, sender, name, phone } = lead;
  const owner = { assignedAgentId, brokerageId };
  await lockOwner(db, owner);
  // Đang đăng nhập thì tính theo email của tài khoản, không theo chữ gõ trong form.
  const email = sender ? (sender.emailVerified ? sender.email : null) : lead.email;
  const userId = sender?.id ?? null;
  const lastAt = [
    lead.createdAt,
    lead.tourRepliedAt,
    lead.replies[0]?.createdAt,
    lead.homeSets[0]?.createdAt,
  ].reduce<Date>((last, at) => (at && at > last ? at : last), lead.createdAt);
  const match = await findMatch(db, owner, { userId, email, phone, name });
  const thread = match
    ? await db.clientThread.update({
        where: { id: match.id },
        data: {
          userId: match.userId ?? userId,
          email: match.email ?? email,
          ...(lastAt > match.lastAt ? { lastAt } : {}),
        },
        select: { id: true },
      })
    : await db.clientThread.create({
        data: { brokerageId, userId, email, lastAt },
        select: { id: true },
      });
  await db.lead.update({ where: { id }, data: { threadId: thread.id }, select: { id: true } });
  if (lead.status === 'new') await markUnread(db, thread.id);
}

/** Xếp những tin khớp `where` mà chưa thuộc cuộc nào, cũ trước. */
export async function placeLoose(db: Db, where: Prisma.LeadWhereInput, take?: number) {
  const loose = await db.lead.findMany({
    where: { AND: [where], threadId: null },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take,
    select: { id: true },
  });
  for (const { id } of loose) await placeLead(db, id);
  return loose.length;
}

/** Khách vừa đổi người phụ trách, hoặc vừa rõ là ai: nhập vào cuộc có sẵn của họ nếu có. */
export async function mergeThread(db: Db, id: string): Promise<void> {
  const thread = await db.clientThread.findUnique({
    where: { id },
    select: {
      userId: true,
      email: true,
      lastAt: true,
      clientSeenAt: true,
      hasNews: true,
      _count: { select: { leads: { where: { status: 'new' } } } },
      leads: {
        orderBy: { createdAt: 'desc' },
        take: 1,
        select: { assignedAgentId: true, brokerageId: true, name: true, phone: true },
      },
    },
  });
  const [lead] = thread?.leads ?? [];
  if (!thread || !lead) return;
  const { userId, email, lastAt, clientSeenAt, hasNews } = thread;
  const { assignedAgentId, brokerageId, name, phone } = lead;
  const owner = { assignedAgentId, brokerageId };
  await lockOwner(db, owner);
  const match = await findMatch(db, owner, { userId, email, phone, name }, id);
  if (!match) {
    await db.clientThread.update({ where: { id }, data: { brokerageId }, select: { id: true } });
    return;
  }
  await db.lead.updateMany({ where: { threadId: id }, data: { threadId: match.id } });
  await db.clientThread.update({
    where: { id: match.id },
    data: {
      userId: match.userId ?? userId,
      email: match.email ?? email,
      lastAt: lastAt > match.lastAt ? lastAt : match.lastAt,
      hasNews: hasNews || match.hasNews,
      // Mốc sớm hơn: thà gửi thừa một mail còn hơn để khách không biết có lời mới.
      clientSeenAt:
        clientSeenAt && match.clientSeenAt && clientSeenAt < match.clientSeenAt
          ? clientSeenAt
          : clientSeenAt && match.clientSeenAt,
    },
    select: { id: true },
  });
  // Việc chưa đọc đi theo sang cuộc này, dù người nhận đã đọc hết phần cũ của nó.
  if (hasNews || thread._count.leads > 0) await markUnread(db, match.id);
  await db.clientThread.delete({ where: { id }, select: { id: true } });
}

/** Khách vừa viết lại lúc đăng nhập: cuộc này là của tài khoản đó. */
export async function claimThread(db: Db, leadId: string, userId: string): Promise<void> {
  const thread = await db.clientThread.findFirst({
    where: { leads: { some: { id: leadId } }, userId: null },
    select: { id: true },
  });
  if (!thread) return;
  await db.clientThread.update({
    where: { id: thread.id },
    data: { userId },
    select: { id: true },
  });
  await mergeThread(db, thread.id);
}

/** Ai cũng phải mở lại mới tính là đã đọc. */
const markUnread = (db: Db, threadId: string) =>
  db.threadRead.updateMany({ where: { threadId }, data: { isCurrent: false } });

/** Công ty vừa đáp lại: cuộc lên đầu hộp thư, và không còn việc gì chờ đọc. */
export const touchThread = (db: Db, leadId: string) =>
  db.clientThread.updateMany({
    where: { leads: { some: { id: leadId } } },
    data: { lastAt: new Date(), hasNews: false },
  });

/** Khách vừa viết, trả lời giờ hẹn hay chọn nhà: cuộc lên đầu hộp thư và thành chưa đọc. */
export async function clientActed(db: Db, leadId: string): Promise<void> {
  const threads = await db.clientThread.updateManyAndReturn({
    where: { leads: { some: { id: leadId } } },
    data: { lastAt: new Date(), hasNews: true },
    select: { id: true },
  });
  for (const { id } of threads) await markUnread(db, id);
}
