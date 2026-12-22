import type { ListingCard } from '@homes/shared';
import createClient from 'openapi-fetch';
import { describe, expect, it } from 'vitest';
import type { paths } from '@/lib/api/schema';
import { fetchHomePage } from './queries';

const home = (id: string) => ({ id }) as ListingCard;

/** API giả: đường dẫn không có trong `routes` thì lỗi mạng. */
const apiWith = (routes: Record<string, unknown>) =>
  createClient<paths>({
    baseUrl: 'http://api.test',
    fetch: async (request) => {
      const body = routes[new URL(request.url).pathname.replace('/api/v1/listings', '')];
      if (!body) throw new TypeError('Failed to fetch');
      return Response.json(body);
    },
  });

describe('fetchHomePage', () => {
  it('bỏ căn đã nằm ở đầu trang khỏi danh sách mới nhất, chỉ giữ ba căn', async () => {
    const page = await fetchHomePage(
      apiWith({
        '/featured': { data: { home: home('b'), photos: null } },
        '': { data: ['a', 'b', 'c', 'd'].map(home), meta: { nextCursor: null, limit: 4 } },
        '/areas': { data: [], meta: { totalHomes: 9, totalAreas: 0 } },
      }),
    );
    expect(page.newest?.map(({ id }) => id)).toEqual(['a', 'c', 'd']);
    expect(page.totalHomes).toBe(9);
  });

  it('một phần lỗi thì phần khác vẫn có dữ liệu', async () => {
    const page = await fetchHomePage(apiWith({ '/featured': { data: { home: home('a') } } }));
    expect(page.featured?.home.id).toBe('a');
    expect(page).toMatchObject({ newest: null, areas: [], totalHomes: null });
  });
});
