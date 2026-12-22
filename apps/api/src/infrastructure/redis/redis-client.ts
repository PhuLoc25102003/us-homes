import { Redis } from '@upstash/redis';

/** Token DI, giá trị là `Redis` hoặc `null` khi chưa cấu hình Upstash. */
export const REDIS_CLIENT = Symbol('REDIS_CLIENT');

export type RedisClient = Redis;

const UPSTASH_TIMEOUT_MS = 2_000;

/** Gọi Upstash qua REST nên không giữ kết nối TCP, hợp với Render gói Free hay ngủ. */
export function createRedisClient(url: string, token: string): RedisClient {
  return new Redis({
    url,
    token,
    enableTelemetry: false,
    // Rate limit chạy trong mỗi request: lỗi thì chuyển ngay sang đếm trong bộ nhớ, không thử lại.
    retry: false,
    signal: () => AbortSignal.timeout(UPSTASH_TIMEOUT_MS),
  });
}
