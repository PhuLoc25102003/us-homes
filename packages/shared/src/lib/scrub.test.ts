import { describe, expect, it } from 'vitest';
import { scrub, scrubText, SCRUBBED } from './scrub';

describe('scrubText', () => {
  it.each([
    ['No user maria.lopez+tx@example.com found', `No user ${SCRUBBED} found`],
    [
      'Key (email)=(maria@example.com) already exists.',
      `Key (email)=(${SCRUBBED}) already exists.`,
    ],
    ['email=maria%40example.com', SCRUBBED],
    ['Call (512) 555-2147 now', `Call ${SCRUBBED} now`],
    ['Call +15125552147', `Call ${SCRUBBED}`],
    ['Call 512.555.2147', `Call ${SCRUBBED}`],
  ])('%s', (text, expected) => {
    expect(scrubText(text)).toBe(expected);
  });

  it('bỏ chuỗi truy vấn, giữ đường dẫn', () => {
    expect(scrubText('GET https://homes.test/reset-password?token=abc.def&x=1 failed')).toBe(
      'GET https://homes.test/reset-password failed',
    );
  });

  it('không đụng tới mã theo dõi, thời điểm và câu SQL', () => {
    for (const text of [
      '0d8f5a0e-5125-4552-9147-51255521470a',
      '4bf92f3577b34da6a3ce929d0e0e4736',
      '2026-12-23T04:05:06.123Z',
      'SELECT "id" FROM "Listing" WHERE "id" = $1 LIMIT $2',
    ]) {
      expect(scrubText(text)).toBe(text);
    }
  });

  it('bỏ dữ liệu mà Prisma in vào câu lỗi, giữ tên lệnh và lý do', () => {
    const message = [
      '',
      'Invalid `prisma.lead.create()` invocation:',
      '',
      '{',
      '  data: {',
      '    name: "Maria Lopez",',
      '    message: "My husband lost his job",',
      '?   agentId?: String',
      '  }',
      '}',
      '',
      'Argument `agentId` is missing.',
    ].join('\n');
    expect(scrubText(message)).toBe(
      'Invalid `prisma.lead.create()` invocation: Argument `agentId` is missing.',
    );
  });
});

describe('scrub', () => {
  it('lọc theo tên trường ở mọi cấp, giữ nguyên phần còn lại', () => {
    expect(
      scrub({
        level: 'error',
        tags: { requestId: 'r-1' },
        contexts: { lead: { contactEmail: 'x', phone: 1, homeId: 'h1' } },
        attributes: {
          'http.request.header.cookie': { value: 'session=1', type: 'string' },
          'url.query': 'token=1',
          'db.query.text': 'SELECT 1',
        },
        breadcrumbs: [{ data: { url: '/homes?q=Maria+Lopez' } }],
      }),
    ).toEqual({
      level: 'error',
      tags: { requestId: 'r-1' },
      contexts: { lead: { contactEmail: SCRUBBED, phone: SCRUBBED, homeId: 'h1' } },
      attributes: {
        'http.request.header.cookie': SCRUBBED,
        'url.query': SCRUBBED,
        'db.query.text': 'SELECT 1',
      },
      breadcrumbs: [{ data: { url: '/homes' } }],
    });
  });

  it('dừng ở cấu trúc quá sâu hoặc tự trỏ về mình', () => {
    const loop: Record<string, unknown> = {};
    loop.self = loop;
    expect(JSON.stringify(scrub(loop))).toContain(SCRUBBED);
  });
});
