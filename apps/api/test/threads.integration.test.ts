import type { NestFastifyApplication } from '@nestjs/platform-fastify';
import type { ClientThread, ClientTurn, Thread, Turn } from '@homes/shared';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { MailService, type Mail } from '../src/infrastructure/mail/mail.service';
import { PrismaService } from '../src/infrastructure/prisma/prisma.service';
import { ReplyMailsService } from '../src/modules/leads/reply-mails.service';
import { ThreadsRepository } from '../src/modules/leads/threads.repository';
import { createTestApp } from './support/app';
import { resetDatabase } from './support/database';
import { createBrokerage, createListing, createUser, freshIp } from './support/factories';

let app: NestFastifyApplication;
let prisma: PrismaService;
type User = Awaited<ReturnType<typeof createUser>>;
const outbox: Mail[] = [];
const http = () => request(app.getHttpServer());

beforeAll(async () => {
  app = await createTestApp({}, {}, { outbox });
  prisma = app.get(PrismaService);
});
beforeEach(async () => {
  outbox.length = 0;
  await resetDatabase(prisma);
});
afterAll(() => app.close());

const PHONE = '+14085550123';

async function setUp() {
  const { id: brokerageId } = await createBrokerage(app);
  const staff = (displayName: string, role: 'AGENT' | 'BROKER_ADMIN' = 'AGENT') =>
    createUser(app, { role, brokerageId, displayName });
  const agent = await staff('Ann Agent');
  const colleague = await staff('Cole Colleague');
  const manager = await staff('Max Manager', 'BROKER_ADMIN');
  const homeOf = (user: User) => createListing(app, { agentId: user.id, brokerageId });
  return { brokerageId, agent, colleague, manager, homeOf };
}

/** Gửi form liên hệ như khách, có `as` thì đang đăng nhập. */
async function ask(listingId: string, body: object = {}, as?: User): Promise<string> {
  const call = http().post('/api/v1/leads').set(freshIp());
  if (as) void call.set(as.auth);
  const { body: sent } = await call
    .send({ listingId, name: 'Jane', email: 'jane@example.com', message: 'Hi', ...body })
    .expect(202);
  return (sent as { data: { id: string } }).data.id;
}
const withPhone = { phone: PHONE, contactConsent: true, consentText: 'I agree' };
const inbox = async (user: User, query = '') =>
  (
    (await http().get(`/api/v1/leads/threads${query}`).set(user.auth).expect(200)).body as {
      data: Thread[];
    }
  ).data;
const turnsOf = async (user: User, id: string, query = '') =>
  (await http().get(`/api/v1/leads/threads/${id}/turns${query}`).set(user.auth).expect(200))
    .body as { data: Turn[]; meta: { nextCursor: string | null } };
const reply = (user: User, id: string, message = 'Yes') =>
  http().post(`/api/v1/leads/${id}/replies`).set(user.auth).send({ message });
const mine = async (user: User) =>
  (
    (await http().get('/api/v1/users/me/threads').set(user.auth).expect(200)).body as {
      data: ClientThread[];
    }
  ).data;
const later = (seconds: number) => new Date(Date.now() + seconds * 1000);
const sendMails = (at = later(61)) => app.get(ReplyMailsService).sendDue(at);
const homeCounts = (threads: Thread[]) => threads.map(({ leads }) => leads.length).sort();

describe('gộp tin theo khách', () => {
  it('hỏi hai căn của cùng agent thì một cuộc, dòng thời gian đủ cả hai và chia trang đúng', async () => {
    const { agent, homeOf } = await setUp();
    const [first, second] = [await homeOf(agent), await homeOf(agent)];
    const a = await ask(first.id, { message: 'First?' });
    const b = await ask(second.id, { message: 'Second?' });
    const threads = await inbox(agent);
    expect(threads).toHaveLength(1);
    const [thread] = threads;
    expect(thread).toMatchObject({
      name: 'Jane',
      hasAccount: false,
      photoUrl: null,
      status: 'new',
      last: { fromClient: true, message: 'Second?', homes: null },
    });
    expect(thread!.leads.map(({ id }) => id)).toEqual([b, a]);

    // Trả lời một lần là hết chờ ở cả hai căn.
    await reply(agent, b, 'Both are open').expect(201);
    expect(await inbox(agent)).toMatchObject([
      { status: 'contacted', last: { fromClient: false, message: 'Both are open' } },
    ]);
    expect(await prisma.lead.count({ where: { firstRepliedAt: null } })).toBe(0);

    const seen: Turn[] = [];
    let cursor: string | null = '';
    while (cursor !== null) {
      const page = await turnsOf(agent, thread!.id, `?limit=1${cursor && `&cursor=${cursor}`}`);
      seen.push(...page.data);
      cursor = page.meta.nextCursor;
    }
    expect(seen.map(({ kind, message }) => [kind, message])).toEqual([
      ['said', 'Both are open'],
      ['asked', 'Second?'],
      ['asked', 'First?'],
    ]);
    // Mở được bằng mã của một tin, như link trong thông báo.
    const { body } = await http().get(`/api/v1/leads/threads/${a}`).set(agent.auth).expect(200);
    expect((body as { data: Thread }).data.id).toBe(thread!.id);
  });

  it('khách cũ viết thêm thì lên đầu', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    const id = await ask(home.id);
    await ask(home.id, { name: 'Bob', email: 'bob@example.com' });
    expect((await inbox(agent)).map(({ name }) => name)).toEqual(['Bob', 'Jane']);
    await http()
      .post(`/api/v1/users/me/messages/${id}/replies`)
      .set(jane.auth)
      .send({ message: 'Still there?' })
      .expect(201);
    expect((await inbox(agent)).map(({ name }) => name)).toEqual(['Jane', 'Bob']);
  });

  it('cùng tài khoản thì gộp dù gõ email khác; tin vãng lai trùng email được đánh dấu', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    const guest = await ask(home.id);
    expect(await inbox(agent)).toMatchObject([{ hasAccount: false }]);
    await ask(home.id, { email: 'work@example.com' }, jane);
    await ask(home.id, {}, jane);
    const [thread, ...rest] = await inbox(agent);
    expect(rest).toEqual([]);
    expect(thread).toMatchObject({ hasAccount: true });
    const { data } = await turnsOf(agent, thread!.id);
    expect(
      data.map((turn) => [turn.id === guest, turn.kind === 'asked' && turn.isUnverified]),
    ).toEqual([
      [false, false],
      [false, false],
      [true, true],
    ]);
  });

  it('gõ email của người khác lúc đăng nhập thì không chen vào cuộc của người đó', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const mallory = await createUser(app, { email: 'mal@example.com', emailVerified: true });
    await ask(home.id, { message: 'Private' });
    await ask(home.id, { name: 'Mallory' }, mallory);
    expect(await inbox(agent)).toHaveLength(2);
    const [own, ...others] = await mine(mallory);
    expect(others).toEqual([]);
    const { body } = await http()
      .get(`/api/v1/users/me/threads/${own!.id}/turns`)
      .set(mallory.auth)
      .expect(200);
    expect(JSON.stringify(body)).not.toContain('Private');
  });

  it('chỉ trùng số điện thoại thì không gộp, chỉ gợi ý', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    await ask(home.id, withPhone);
    await ask(home.id, { ...withPhone, name: 'John', email: 'john@example.com' });
    const threads = await inbox(agent);
    expect(
      threads.map(({ name, samePhone }) => [name, samePhone.map((other) => other.name)]),
    ).toEqual([
      ['John', ['Jane']],
      ['Jane', ['John']],
    ]);
  });

  it('khách gọi điện, chỉ có số: cùng số và cùng tên thì gộp', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const add = (name: string) =>
      http()
        .post('/api/v1/leads/clients')
        .set(agent.auth)
        .send({ listingId: home.id, name, phone: PHONE })
        .expect(201);
    await add('Pat Lee');
    await add('pat lee');
    await add('Kim Lee');
    expect(homeCounts(await inbox(agent))).toEqual([1, 2]);
  });

  it('lọc theo trạng thái của cả cuộc, và tìm theo địa chỉ', async () => {
    const { agent, homeOf } = await setUp();
    const [home, other] = [await homeOf(agent), await homeOf(agent)];
    const a = await ask(home.id);
    await ask(other.id);
    await http().patch(`/api/v1/leads/${a}`).set(agent.auth).send({ status: 'closed' }).expect(200);
    expect(await inbox(agent, '?status=closed')).toEqual([]);
    expect(await inbox(agent, '?status=new')).toHaveLength(1);
    await prisma.lead.updateMany({ data: { status: 'closed' } });
    expect(await inbox(agent, '?status=closed')).toMatchObject([{ status: 'closed' }]);
    expect(await inbox(agent, '?status=contacted')).toEqual([]);
    const find = async (text: string) =>
      (
        (
          await http()
            .post('/api/v1/leads/threads/search')
            .set(agent.auth)
            .send({ text })
            .expect(200)
        ).body as { data: Thread[] }
      ).data;
    expect(await find(home.addressLine)).toHaveLength(1);
    expect(await find('nowhere')).toEqual([]);
  });
});

describe('ai xem được', () => {
  it('mỗi agent một cuộc và không đọc của nhau; quản lý thấy cả hai; công ty khác không thấy', async () => {
    const { agent, colleague, manager, homeOf } = await setUp();
    await ask((await homeOf(agent)).id, { message: 'To Ann' });
    await ask((await homeOf(colleague)).id, { message: 'To Cole' });
    const other = await createBrokerage(app);
    const rival = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id });
    const buyer = await createUser(app);
    const [own] = await inbox(agent);
    expect(await inbox(manager)).toHaveLength(2);
    expect(await inbox(rival)).toEqual([]);
    expect(JSON.stringify(await inbox(colleague))).not.toContain('To Ann');
    const url = `/api/v1/leads/threads/${own!.id}`;
    for (const path of [url, `${url}/turns`, `${url}/changes`]) {
      await http().get(path).expect(401);
      await http().get(path).set(buyer.auth).expect(403);
      await http().get(path).set(colleague.auth).expect(404);
      await http().get(path).set(rival.auth).expect(404);
      await http().get(path).set(manager.auth).expect(200);
    }
    expect(await prisma.auditLog.count({ where: { action: 'lead.view' } })).toBe(1);
  });

  it('chuyển khách là chuyển cả cuộc, và nhập vào cuộc sẵn có của người nhận', async () => {
    const { agent, colleague, manager, homeOf } = await setUp();
    const home = await homeOf(agent);
    const a = await ask(home.id);
    await ask((await homeOf(agent)).id);
    await ask((await homeOf(colleague)).id);
    await http()
      .put(`/api/v1/leads/${a}/agent`)
      .set(manager.auth)
      .send({ agentId: colleague.id })
      .expect(204);
    expect(await inbox(agent)).toEqual([]);
    expect(homeCounts(await inbox(colleague))).toEqual([3]);
    expect(await prisma.clientThread.count()).toBe(1);
  });

  it('nhân viên rời công ty thì khách nhập vào cuộc sẵn có của người nhận', async () => {
    const { agent, colleague, manager, homeOf } = await setUp();
    await ask((await homeOf(agent)).id);
    await ask((await homeOf(colleague)).id);
    await http()
      .post(`/api/v1/agents/staff/${agent.id}/remove`)
      .set(manager.auth)
      .send({ transferToId: colleague.id })
      .expect((res) => expect(res.status).toBeLessThan(300));
    expect(homeCounts(await inbox(colleague))).toEqual([2]);
  });

  it('tin có từ trước khi có cuộc trò chuyện được xếp vào sau, một lần là đủ', async () => {
    const { agent, brokerageId, homeOf } = await setUp();
    const home = await homeOf(agent);
    const data = { listingId: home.id, brokerageId, assignedAgentId: agent.id, name: 'Jane' };
    await prisma.lead.createMany({
      data: [
        { ...data, email: 'jane@example.com' },
        { ...data, email: 'jane@example.com' },
        { ...data, email: 'bob@example.com' },
      ],
    });
    const threads = app.get(ThreadsRepository);
    expect(await threads.tidy()).toBe(3);
    expect(await threads.tidy()).toBe(0);
    expect(homeCounts(await inbox(agent))).toEqual([1, 2]);
  });
});

describe('đã đọc và chưa đọc', () => {
  const countsOf = async (user: User) =>
    (
      (await http().get('/api/v1/leads/counts').set(user.auth).expect(200)).body as {
        data: { leads: number; unreadLeads: number };
      }
    ).data;
  const read = (user: User, id: string) =>
    http().put(`/api/v1/leads/threads/${id}/read`).set(user.auth);
  const writeBack = (user: User, id: string) =>
    http().post(`/api/v1/users/me/messages/${id}/replies`).set(user.auth).send({ message: 'Hm?' });
  const newsOf = async (user: User) =>
    (
      (await http().get('/api/v1/notifications').set(user.auth).expect(200)).body as {
        data: { kind: string; isRead: boolean }[];
      }
    ).data;

  it('mở là đã đọc với riêng người mở, khách viết thêm thì chưa đọc lại', async () => {
    const { agent, manager, homeOf } = await setUp();
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    const lead = await ask((await homeOf(agent)).id, {}, jane);
    // Hai tin của một khách là một cuộc, nên số chưa đọc là 1.
    await ask((await homeOf(agent)).id, {}, jane);
    const [thread] = await inbox(agent);
    expect(thread!.isUnread).toBe(true);
    expect(await countsOf(agent)).toMatchObject({ leads: 2, unreadLeads: 1 });
    expect((await newsOf(agent)).every(({ isRead }) => !isRead)).toBe(true);

    await read(agent, thread!.id).expect(204);
    await read(agent, thread!.id).expect(204);
    // Đã đọc nhưng vẫn còn nợ câu trả lời.
    expect(await countsOf(agent)).toMatchObject({ leads: 2, unreadLeads: 0 });
    expect(await inbox(agent)).toMatchObject([{ isUnread: false, status: 'new' }]);
    expect((await newsOf(agent)).every(({ isRead }) => isRead)).toBe(true);
    expect(await inbox(manager)).toMatchObject([{ isUnread: true }]);
    expect((await countsOf(manager)).unreadLeads).toBe(1);

    await writeBack(jane, lead).expect(201);
    expect((await countsOf(agent)).unreadLeads).toBe(1);
    expect(await newsOf(agent)).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ kind: 'client_reply', isRead: false }),
        expect.objectContaining({ kind: 'new_client', isRead: true }),
      ]),
    );
    // Agent trả lời xong thì quản lý cũng không còn gì phải đọc.
    await reply(agent, lead).expect(201);
    expect((await countsOf(agent)).unreadLeads).toBe(0);
    expect((await countsOf(manager)).unreadLeads).toBe(0);
  });

  it('đếm theo cuộc: chỉ cuộc có việc mới, chưa mở, và trong phạm vi được xem', async () => {
    const { agent, colleague, manager, homeOf } = await setUp();
    const other = await setUp();
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    // Một cuộc vừa có tin mới vừa có lời khách viết thêm: vẫn là một.
    const lead = await ask((await homeOf(agent)).id, {}, jane);
    await writeBack(jane, lead).expect(201);
    // Đã trả lời xong thì không còn là việc mới.
    const done = await ask((await homeOf(agent)).id, { email: 'done@example.com' });
    await reply(agent, done).expect(201);
    await ask((await homeOf(agent)).id, { email: 'ann@example.com' });
    await ask((await homeOf(colleague)).id, { email: 'bob@example.com' });
    await ask((await other.homeOf(other.agent)).id, { email: 'eve@example.com' });
    // Tin chưa xếp vào cuộc nào thì hộp thư chưa hiện, nên số trên huy hiệu cũng chưa tính.
    const loose = await ask((await homeOf(agent)).id, { email: 'loose@example.com' });
    await prisma.lead.update({ where: { id: loose }, data: { threadId: null } });

    const unread = async (user: User) => (await countsOf(user)).unreadLeads;
    expect(await unread(agent)).toBe(2);
    expect(await unread(colleague)).toBe(1);
    expect(await unread(manager)).toBe(3);
    expect(await unread(other.manager)).toBe(1);
    const shown = (await inbox(manager)).filter(({ isUnread }) => isUnread);
    expect(shown).toHaveLength(3);
    await read(manager, shown[0]!.id).expect(204);
    expect(await unread(manager)).toBe(2);
    expect(await unread(agent)).toBe(2);
  });

  it('khách viết vào tin đã đóng vẫn báo chưa đọc', async () => {
    const { agent, homeOf } = await setUp();
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    const lead = await ask((await homeOf(agent)).id, {}, jane);
    const close = () =>
      http().patch(`/api/v1/leads/${lead}`).set(agent.auth).send({ status: 'closed' }).expect(200);
    await close();
    expect((await countsOf(agent)).unreadLeads).toBe(0);
    await writeBack(jane, lead).expect(201);
    expect(await inbox(agent)).toMatchObject([{ isUnread: true, status: 'closed' }]);
    expect(await countsOf(agent)).toMatchObject({ leads: 0, unreadLeads: 1 });
    await close();
    expect((await countsOf(agent)).unreadLeads).toBe(0);
  });

  it('khách được chuyển sang cuộc đã đọc của người nhận thì cuộc đó thành chưa đọc', async () => {
    const { agent, colleague, manager, homeOf } = await setUp();
    await ask((await homeOf(colleague)).id);
    await read(colleague, (await inbox(colleague))[0]!.id).expect(204);
    const moved = await ask((await homeOf(agent)).id);
    await http()
      .put(`/api/v1/leads/${moved}/agent`)
      .set(manager.auth)
      .send({ agentId: colleague.id })
      .expect(204);
    expect(await inbox(colleague)).toMatchObject([{ isUnread: true }]);
  });

  it('không đánh dấu được cuộc của người khác', async () => {
    const { agent, colleague, homeOf } = await setUp();
    await ask((await homeOf(agent)).id);
    const [thread] = await inbox(agent);
    await read(colleague, thread!.id).expect(404);
    const other = await createBrokerage(app);
    const outsider = await createUser(app, { role: 'BROKER_ADMIN', brokerageId: other.id });
    await read(outsider, thread!.id).expect(404);
    const buyer = await createUser(app);
    await read(buyer, thread!.id).expect(403);
    expect(await prisma.threadRead.count()).toBe(0);
  });
});

describe('ảnh khách', () => {
  const PHOTO = 'https://lh3.googleusercontent.com/a/jane';
  it('chỉ hiện sau khi agent trả lời, khách tắt được, khách vãng lai không bao giờ có', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const jane = await createUser(app, {
      email: 'jane@example.com',
      emailVerified: true,
      image: PHOTO,
    });
    const guest = await ask(home.id);
    await reply(agent, guest).expect(201);
    expect(await inbox(agent)).toMatchObject([{ hasAccount: false, photoUrl: null }]);

    const other = await homeOf(agent);
    await prisma.leadReply.deleteMany();
    const id = await ask(other.id, {}, jane);
    expect(await inbox(agent)).toMatchObject([{ hasAccount: true, photoUrl: null }]);
    expect(JSON.stringify(await inbox(agent))).not.toContain('googleusercontent');
    // Đổi trạng thái bằng tay chưa phải là trả lời.
    await http()
      .patch(`/api/v1/leads/${id}`)
      .set(agent.auth)
      .send({ status: 'contacted' })
      .expect(200);
    expect(await inbox(agent)).toMatchObject([{ photoUrl: null }]);
    await reply(agent, id).expect(201);
    expect(await inbox(agent)).toMatchObject([{ photoUrl: PHOTO }]);
    await prisma.user.update({ where: { id: jane.id }, data: { sharesPhoto: false } });
    expect(await inbox(agent)).toMatchObject([{ photoUrl: null }]);
  });
});

describe('mail cho khách', () => {
  it('mấy lời liền nhau thành một mail, có link mở cuộc trò chuyện', async () => {
    const { agent, homeOf } = await setUp();
    const id = await ask((await homeOf(agent)).id, { locale: 'vi' });
    outbox.length = 0;
    await reply(agent, id, 'Còn <b>nhé</b>').expect(201);
    await reply(agent, id, 'Bạn muốn xem khi nào?').expect(201);
    await sendMails(later(30));
    expect(outbox).toHaveLength(0);
    await sendMails();
    await sendMails();
    expect(outbox).toHaveLength(1);
    const [mail] = outbox;
    expect(mail).toMatchObject({
      to: 'jane@example.com',
      replyTo: { name: 'Ann Agent', address: agent.email },
    });
    expect(mail!.subject).toMatch(/^Về căn nhà /);
    expect(mail!.text).toMatch(
      /Chào Jane,[\s\S]*Còn <b>nhé<\/b>[\s\S]*xem khi nào\?[\s\S]*Ann Agent/,
    );
    expect(mail!.text).toContain('/vi/chat?token=');
    expect(mail!.html).toContain('&lt;b>nhé');
  });

  it('khách đã đọc trên web thì không gửi, mở của người khác thì 404', async () => {
    const { agent, homeOf } = await setUp();
    const jane = await createUser(app, { email: 'jane@example.com', emailVerified: true });
    const stranger = await createUser(app);
    const id = await ask((await homeOf(agent)).id, {}, jane);
    outbox.length = 0;
    await reply(agent, id).expect(201);
    const [thread] = await mine(jane);
    expect(thread).toMatchObject({ agentName: 'Ann Agent', last: { message: 'Yes' } });
    const url = `/api/v1/users/me/threads/${thread!.id}`;
    await http().put(`${url}/seen`).set(stranger.auth).expect(404);
    await http().get(`${url}/turns`).set(stranger.auth).expect(404);
    const homeSet = await prisma.homeSet.create({
      data: { leadId: id, tokenHash: 'h', expiresAt: later(60), message: '' },
    });
    const openedAt = async () =>
      (await prisma.homeSet.findUniqueOrThrow({ where: { id: homeSet.id } })).openedAt;
    // Tải trước ở nền chưa phải là đã xem.
    await http().get(`${url}/turns`).set(jane.auth).expect(200);
    expect(await openedAt()).toBeNull();
    await http().put(`${url}/seen`).set(jane.auth).expect(204);
    expect(await openedAt()).not.toBeNull();
    await sendMails();
    expect(outbox).toHaveLength(0);
    await reply(agent, id, 'One more thing').expect(201);
    await sendMails();
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.text).toContain('/account/messages');
    expect(outbox[0]!.text).not.toMatch(/token=|Yes/);
  });

  it('mail hỏng thì agent thấy và gửi lại được', async () => {
    const { agent, colleague, homeOf } = await setUp();
    const id = await ask((await homeOf(agent)).id);
    outbox.length = 0;
    const { body } = await reply(agent, id).expect(201);
    const replyId = (body as { data: { id: string } }).data.id;
    const [thread] = await inbox(agent);
    const failed = async () => {
      const { data } = await turnsOf(agent, thread!.id);
      return data[0]?.kind === 'said' && data[0].isMailFailed;
    };
    vi.spyOn(app.get(MailService), 'deliver').mockRejectedValueOnce(new Error('down'));
    await sendMails();
    expect(await failed()).toBe(true);
    const url = `/api/v1/leads/${id}/replies/${replyId}/mail`;
    await http().put(url).expect(401);
    await http().put(url).set(colleague.auth).expect(404);
    await http().put(url).set(agent.auth).expect(204);
    expect(await failed()).toBe(false);
    await sendMails();
    expect(outbox).toHaveLength(1);
    await http().put(url).set(agent.auth).expect(404);
  });
});

describe('khách vãng lai mở bằng link', () => {
  const chat = (path: string, body: object) =>
    http().post(`/api/v1/chat${path}`).set(freshIp()).send(body);

  async function link(agent: User, id: string) {
    outbox.length = 0;
    await reply(agent, id, 'Hello').expect(201);
    await sendMails();
    return /token=(\S+)/.exec(outbox[0]!.text)![1]!;
  }

  it('đọc, viết lại, và không thấy thông tin nội bộ', async () => {
    const { agent, homeOf } = await setUp();
    const id = await ask((await homeOf(agent)).id, withPhone);
    await prisma.lead.update({ where: { id }, data: { note: 'secret note' } });
    const token = await link(agent, id);
    const { body } = await chat('', { token }).expect(200);
    expect(body).toMatchObject({ data: { agentName: 'Ann Agent', leads: [{ id }] } });
    const turns = await chat('/turns', { token }).expect(200);
    const { data } = turns.body as { data: ClientTurn[] };
    expect(data.map(({ kind, message }) => [kind, message])).toEqual([
      ['said', 'Hello'],
      ['asked', 'Hi'],
    ]);
    expect(JSON.stringify([body, turns.body])).not.toMatch(/secret|jane|4085550123|isMailFailed/i);

    await chat('/replies', { token, leadId: id, message: 'Sunday?' }).expect(201);
    expect(await inbox(agent)).toMatchObject([
      { status: 'new', hasAccount: false, last: { fromClient: true, message: 'Sunday?' } },
    ]);
    await reply(agent, id, 'Sure').expect(201);
    outbox.length = 0;
    await chat('/seen', { token }).expect(204);
    await sendMails();
    expect(outbox).toHaveLength(0);
  });

  it('trả lời giờ hẹn được; mã sai, và tin của khách khác thì không', async () => {
    const { agent, homeOf } = await setUp();
    const home = await homeOf(agent);
    const id = await ask(home.id);
    const other = await ask(home.id, { email: 'bob@example.com', message: 'Bob here' });
    const token = await link(agent, id);
    const tour = {
      tourDate: new Date('2030-01-05'),
      tourPart: 'morning' as const,
      tourStartsAt: later(86_400),
      tourTimeZone: 'America/Los_Angeles',
    };
    await prisma.lead.updateMany({ data: tour });
    await chat('/visit', { token, leadId: id, reply: 'accepted' }).expect(200);
    // Agent vừa đổi giờ: câu đồng ý với giờ cũ không được tính cho giờ mới.
    const seen = new Date(Date.now() + 1000).toISOString();
    await chat('/visit', { token, leadId: id, reply: 'accepted', startsAt: seen }).expect(400);
    await chat('/visit', { token, leadId: other, reply: 'accepted' }).expect(400);
    await chat('/replies', { token, leadId: other, message: 'x' }).expect(404);
    for (const path of ['', '/turns', '/seen']) await chat(path, { token: 'nope' }).expect(400);
    await chat('/replies', { token: 'nope', leadId: id, message: 'x' }).expect(400);
    expect(JSON.stringify((await chat('/turns', { token }).expect(200)).body)).not.toContain('Bob');
  });
});
