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
  it('trả nhà mới nhất, khu vực và tổng số nhà', async () => {
    const page = await fetchHomePage(
      apiWith({
        '': { data: ['a', 'b'].map(home), meta: { nextCursor: null, limit: 5 } },
        '/areas': { data: [], meta: { totalHomes: 9, totalAreas: 0 } },
      }),
    );
    expect(page.newest?.map(({ id }) => id)).toEqual(['a', 'b']);
    expect(page.totalHomes).toBe(9);
  });

  it('một phần lỗi thì phần khác vẫn có dữ liệu', async () => {
    const page = await fetchHomePage(
      apiWith({ '': { data: [home('a')], meta: { nextCursor: null, limit: 5 } } }),
    );
    expect(page.newest).toHaveLength(1);
    expect(page).toMatchObject({ areas: [], totalHomes: null });
  });
});
