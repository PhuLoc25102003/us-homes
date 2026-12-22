import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { apiUrl, server } from '@/test/server';
import { browserApi } from './client';

/** API có phiên hết hạn: trả 401 tới khi được gia hạn. Đếm số lần mỗi địa chỉ được gọi. */
function expiredSession({ canRefresh }: { canRefresh: boolean }) {
  const calls = { refresh: 0, saved: 0 };
  let isValid = false;
  server.use(
    http.post(apiUrl('/auth/refresh'), () => {
      calls.refresh += 1;
      isValid = canRefresh;
      return new HttpResponse(null, { status: canRefresh ? 200 : 401 });
    }),
    http.get(apiUrl('/saved-homes'), () => {
      calls.saved += 1;
      return isValid ? HttpResponse.json({ data: [] }) : new HttpResponse(null, { status: 401 });
    }),
  );
  return calls;
}

describe('browserApi', () => {
  it('nhiều request cùng hết phiên thì gia hạn một lần rồi gửi lại', async () => {
    const calls = expiredSession({ canRefresh: true });
    const results = await Promise.all([
      browserApi.GET('/api/v1/saved-homes'),
      browserApi.GET('/api/v1/saved-homes'),
    ]);
    expect(results.map(({ response }) => response.status)).toEqual([200, 200]);
    expect(calls).toEqual({ refresh: 1, saved: 4 });
  });

  it('gửi lại thì giữ nguyên nội dung', async () => {
    expiredSession({ canRefresh: true });
    const bodies: unknown[] = [];
    server.use(
      http.post(apiUrl('/saved-searches'), async ({ request }) => {
        bodies.push(await request.json());
        return bodies.length === 1
          ? new HttpResponse(null, { status: 401 })
          : HttpResponse.json({ data: { id: '1' } }, { status: 201 });
      }),
    );
    const body = { filters: { city: 'Austin' } };
    const { response } = await browserApi.POST('/api/v1/saved-searches', { body });
    expect(response.status).toBe(201);
    expect(bodies).toEqual([body, body]);
  });

  it('không gia hạn được thì trả 401, không lặp lại', async () => {
    const calls = expiredSession({ canRefresh: false });
    const { response } = await browserApi.GET('/api/v1/saved-homes');
    expect(response.status).toBe(401);
    expect(calls).toEqual({ refresh: 1, saved: 1 });
  });

  it('sai mật khẩu không kích hoạt gia hạn phiên', async () => {
    const calls = expiredSession({ canRefresh: true });
    server.use(http.post(apiUrl('/auth/login'), () => new HttpResponse(null, { status: 401 })));
    const { response } = await browserApi.POST('/api/v1/auth/login', {
      body: { email: 'ann@example.com', password: 'wrong' },
    });
    expect(response.status).toBe(401);
    expect(calls.refresh).toBe(0);
  });
});
