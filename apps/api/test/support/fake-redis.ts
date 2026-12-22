import { createRedisClient } from '../../src/infrastructure/redis/redis-client';

interface Entry {
  value: string;
  expiresAt: number | null;
}

/**
 * Máy chủ Upstash giả trong bộ nhớ, chỉ có các lệnh API dùng. Đặt `fetch` này vào `globalThis.fetch`
 * để chạy client `@upstash/redis` thật, gồm cả cách nó đóng gói lệnh và đọc kết quả.
 */
export class FakeRedis {
  private readonly data = new Map<string, Entry>();
  failing = false;
  now = () => Date.now();

  readonly client = createRedisClient('https://redis.example.com', 'test-token');

  readonly fetch = (_url: string | URL | Request, init?: RequestInit): Promise<Response> => {
    if (this.failing) return Promise.reject(new Error('Redis không phản hồi'));
    const body = JSON.parse(String(init?.body)) as unknown[];
    // `/pipeline` và `/multi-exec` nhận một mảng lệnh.
    const isBatch = Array.isArray(body[0]);
    const run = (command: unknown) => ({ result: this.run((command as unknown[]).map(String)) });
    return Promise.resolve(Response.json(isBatch ? body.map(run) : run(body)));
  };

  private live(key: string): Entry | undefined {
    const entry = this.data.get(key);
    if (entry?.expiresAt !== null && entry !== undefined && entry.expiresAt <= this.now()) {
      this.data.delete(key);
      return undefined;
    }
    return entry;
  }

  private run([command = '', key = '', ...rest]: string[]): unknown {
    const entry = this.live(key);
    const name = command.toUpperCase();
    const args = rest.map((arg, index) => (index === 0 ? arg : arg.toUpperCase()));
    switch (name) {
      case 'GET':
        return entry?.value ?? null;
      case 'INCR': {
        const value = String(Number(entry?.value ?? 0) + 1);
        this.data.set(key, { value, expiresAt: entry?.expiresAt ?? null });
        return Number(value);
      }
      case 'PTTL':
        if (!entry) return -2;
        return entry.expiresAt === null ? -1 : entry.expiresAt - this.now();
      case 'PEXPIRE':
      case 'EXPIRE': {
        if (!entry || (args[1] === 'NX' && entry.expiresAt !== null)) return 0;
        const unit = name === 'EXPIRE' ? 1000 : 1;
        entry.expiresAt = this.now() + Number(args[0]) * unit;
        return 1;
      }
      case 'SET': {
        if (args.includes('NX') && entry) return null;
        const px = args.indexOf('PX');
        const ex = args.indexOf('EX');
        const ttl = px > 0 ? Number(args[px + 1]) : ex > 0 ? Number(args[ex + 1]) * 1000 : null;
        this.data.set(key, {
          value: args[0] ?? '',
          expiresAt: ttl === null ? null : this.now() + ttl,
        });
        return 'OK';
      }
      default:
        throw new Error(`FakeRedis chưa hỗ trợ ${name}`);
    }
  }
}
