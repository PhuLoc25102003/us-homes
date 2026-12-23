import createClient from 'openapi-fetch';
import { expect, it } from 'vitest';
import type { paths } from '@/lib/api/schema';
import { fetchAgents } from './queries';

const apiWith = (respond: (cursor: string | null) => Response) =>
  createClient<paths>({
    baseUrl: 'http://api.test',
    fetch: async (request) => respond(new URL(request.url).searchParams.get('cursor')),
  });
const page = (id: string, nextCursor: string | null) =>
  Response.json({
    data: [{ id, name: 'Ann', photoUrl: null, bio: '', licenseNumber: null }],
    meta: { nextCursor, limit: 50 },
  });

it('gom đủ agent của mọi trang', async () => {
  const agents = await fetchAgents(
    apiWith((cursor) => (cursor ? page('b', null) : page('a', 'next'))),
  );
  expect(agents?.map(({ id }) => id)).toEqual(['a', 'b']);
  // Câu trả lời cũ trong cache chưa có tóm tắt nhà: vẫn dựng được trang.
  expect(agents?.[0]).toMatchObject({ homeCount: 0, areas: [], homePhotos: [] });
});

it('lỗi giữa chừng trả null, không hiện danh sách thiếu', async () => {
  const agents = await fetchAgents(
    apiWith((cursor) => (cursor ? new Response(null, { status: 500 }) : page('a', 'next'))),
  );
  expect(agents).toBeNull();
});
