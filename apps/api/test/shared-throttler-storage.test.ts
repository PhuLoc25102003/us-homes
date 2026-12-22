import { afterEach, describe, expect, it, vi } from 'vitest';
import { SharedThrottlerStorage } from '../src/infrastructure/redis/shared-throttler.storage';
import { FakeRedis } from './support/fake-redis';

function startRedis() {
  const redis = new FakeRedis();
  vi.stubGlobal('fetch', redis.fetch);
  return redis;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('SharedThrottlerStorage', () => {
  it('đếm theo cửa sổ, chặn khi vượt giới hạn rồi mở lại sau thời gian chặn', async () => {
    const redis = startRedis();
    let now = 1_000_000;
    redis.now = () => now;
    const storage = new SharedThrottlerStorage(redis.client);
    const hit = () => storage.increment('k', 60_000, 2, 30_000, 'ip');

    expect(await hit()).toEqual({
      totalHits: 1,
      timeToExpire: 60,
      isBlocked: false,
      timeToBlockExpire: 0,
    });
    await hit();
    expect(await hit()).toMatchObject({ totalHits: 3, isBlocked: true, timeToBlockExpire: 30 });

    now += 10_000;
    expect(await hit()).toMatchObject({ isBlocked: true, timeToBlockExpire: 20 });

    now += 60_000;
    expect(await hit()).toMatchObject({ totalHits: 1, isBlocked: false });
  });

  it('không có thời gian chặn thì chặn tới hết cửa sổ', async () => {
    const storage = new SharedThrottlerStorage(startRedis().client);

    await storage.increment('k', 60_000, 1, 0, 'ip');

    expect(await storage.increment('k', 60_000, 1, 0, 'ip')).toMatchObject({
      isBlocked: true,
      timeToBlockExpire: 60,
    });
  });

  it('không có Redis thì dùng bộ đếm trong bộ nhớ', async () => {
    const storage = new SharedThrottlerStorage(null);

    await storage.increment('k', 60_000, 1, 60_000, 'ip');

    expect(await storage.increment('k', 60_000, 1, 60_000, 'ip')).toMatchObject({
      isBlocked: true,
    });
    storage.onApplicationShutdown();
  });

  it('hai instance dùng chung một bộ đếm', async () => {
    const { client } = startRedis();
    const hit = (storage: SharedThrottlerStorage) =>
      storage.increment('k', 60_000, 1, 60_000, 'ip');

    await hit(new SharedThrottlerStorage(client));

    expect(await hit(new SharedThrottlerStorage(client))).toMatchObject({ isBlocked: true });
  });

  it('Redis lỗi thì vẫn chặn được bằng bộ đếm trong bộ nhớ', async () => {
    const redis = startRedis();
    redis.failing = true;
    const storage = new SharedThrottlerStorage(redis.client);

    await storage.increment('k', 60_000, 1, 60_000, 'ip');

    expect(await storage.increment('k', 60_000, 1, 60_000, 'ip')).toMatchObject({
      isBlocked: true,
    });
    storage.onApplicationShutdown();
  });
});
