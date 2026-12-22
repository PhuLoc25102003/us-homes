import type { ConfigService } from '@nestjs/config';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Env } from '../src/config/env';
import { GeocodingService } from '../src/infrastructure/geocoding/geocoding.service';
import { TurnstileService } from '../src/infrastructure/turnstile/turnstile.service';
import { WebCacheService } from '../src/infrastructure/web-cache/web-cache.service';

const config = (values: Partial<Env>) =>
  ({ get: (key: keyof Env) => values[key] }) as unknown as ConfigService<Env, true>;
const stubFetch = (respond: () => Promise<Response>) => {
  const mock = vi.fn<typeof fetch>(respond);
  vi.stubGlobal('fetch', mock);
  return mock;
};
afterEach(() => vi.unstubAllGlobals());

describe('GeocodingService', () => {
  const address = {
    addressLine: '5 Market St',
    city: 'San Jose',
    state: 'CA',
    postalCode: '95113',
  };
  const service = new GeocodingService(config({ GEOCODER_URL: 'https://geo.test/find' }));
  const match = (state: string) => ({
    coordinates: { x: -121.89, y: 37.33 },
    addressComponents: { state },
  });
  const answer = (...addressMatches: object[]) =>
    stubFetch(() => Promise.resolve(Response.json({ result: { addressMatches } })));

  it('lấy kết quả cùng bang', async () => {
    const fetchMock = answer(match('NV'), match('CA'));
    expect(await service.locate(address)).toEqual({ latitude: 37.33, longitude: -121.89 });
    const url = new URL(fetchMock.mock.calls[0]?.[0] as string);
    expect(url.searchParams.get('address')).toBe('5 Market St, San Jose, CA 95113');
  });

  it('không có kết quả, khác bang, dịch vụ lỗi hoặc đã tắt thì trả null', async () => {
    answer();
    expect(await service.locate(address)).toBeNull();
    answer(match('NV'));
    expect(await service.locate(address)).toBeNull();
    stubFetch(() => Promise.reject(new Error('down')));
    expect(await service.locate(address)).toBeNull();
    const fetchMock = answer(match('CA'));
    expect(await new GeocodingService(config({ GEOCODER_URL: '' })).locate(address)).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('TurnstileService', () => {
  const service = new TurnstileService(config({ TURNSTILE_SECRET: 'secret' }));
  const answer = (success: boolean) => stubFetch(() => Promise.resolve(Response.json({ success })));

  it('gửi secret, token và IP cho Cloudflare', async () => {
    const fetchMock = answer(true);
    await expect(service.assertHuman('token', '10.0.0.1')).resolves.toBeUndefined();
    expect(String(fetchMock.mock.calls[0]?.[1]?.body)).toBe(
      'secret=secret&response=token&remoteip=10.0.0.1',
    );
  });

  it('token sai, thiếu token hoặc Cloudflare lỗi thì chặn', async () => {
    answer(false);
    await expect(service.assertHuman('token', '10.0.0.1')).rejects.toThrow('Bot check failed');
    stubFetch(() => Promise.reject(new Error('down')));
    await expect(service.assertHuman('token', '10.0.0.1')).rejects.toThrow('Bot check failed');
    const fetchMock = answer(true);
    await expect(service.assertHuman(undefined, '10.0.0.1')).rejects.toThrow('Bot check failed');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('chưa có secret thì bỏ qua', async () => {
    const fetchMock = answer(false);
    const off = new TurnstileService(config({ TURNSTILE_SECRET: '' }));
    await expect(off.assertHuman(undefined, '10.0.0.1')).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('WebCacheService', () => {
  const settings = {
    WEB_REVALIDATE_URL: 'https://web.test/api/revalidate',
    REVALIDATE_SECRET: 's',
  };

  it('gửi tag kèm secret', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(new Response(null, { status: 204 })));
    await new WebCacheService(config(settings)).refresh(['listings']);
    expect(fetchMock).toHaveBeenCalledWith(
      settings.WEB_REVALIDATE_URL,
      expect.objectContaining({
        body: '{"tags":["listings"]}',
        headers: expect.objectContaining({ authorization: 'Bearer s' }),
      }),
    );
  });

  it('web lỗi thì không làm hỏng thao tác, chưa cấu hình thì không gọi', async () => {
    stubFetch(() => Promise.reject(new Error('down')));
    await expect(new WebCacheService(config(settings)).refresh(['listings'])).resolves.toBe(
      undefined,
    );
    const fetchMock = stubFetch(() => Promise.resolve(new Response()));
    await new WebCacheService(config({ ...settings, REVALIDATE_SECRET: '' })).refresh(['listings']);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
