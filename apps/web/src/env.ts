import { createEnv } from '@t3-oss/env-nextjs';
import { z } from 'zod';

/** Env của web kiểm bằng Zod khi build và khởi động; biến server và `NEXT_PUBLIC_` tách rõ. */
export const env = createEnv({
  server: {
    SITE_URL: z.url().default('http://localhost:3000'),
    /** Origin API mà server Next gọi. Trống thì dùng `NEXT_PUBLIC_API_URL`. */
    API_INTERNAL_URL: z.union([z.literal(''), z.url()]).default(''),
    /** Khoá để API báo làm mới trang công khai. Trống thì `/api/revalidate` từ chối mọi lệnh. */
    REVALIDATE_SECRET: z.string().min(32).optional(),
    /** Tên miền công khai của kho ảnh, giống biến cùng tên ở API. `next.config.ts` đọc khi build. */
    STORAGE_PUBLIC_URL: z.url().optional(),
    /** Tên miền ảnh của MLS, cách nhau bằng dấu phẩy. `next.config.ts` đọc khi build. */
    MLS_PHOTO_HOSTS: z.string().optional(),
  },
  client: {
    NEXT_PUBLIC_API_URL: z.url().default('http://localhost:4000'),
    /** Origin nhận WebSocket. Trống thì là API; bản demo thì `next.config.ts` tự điền. */
    NEXT_PUBLIC_LIVE_URL: z.union([z.literal(''), z.url()]).default(''),
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: z.string().default(''),
    /** Theo dõi lỗi. Trống thì trình duyệt và server không tải SDK. */
    NEXT_PUBLIC_SENTRY_DSN: z.url().optional(),
    /** Tỉ lệ lượt xem được ghi trace, từ 0 tới 1. Trống: 10% ở production, tất cả ở nơi khác. */
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: z.coerce.number().min(0).max(1).optional(),
  },
  runtimeEnv: {
    SITE_URL: process.env.SITE_URL,
    API_INTERNAL_URL: process.env.API_INTERNAL_URL,
    REVALIDATE_SECRET: process.env.REVALIDATE_SECRET,
    STORAGE_PUBLIC_URL: process.env.STORAGE_PUBLIC_URL,
    MLS_PHOTO_HOSTS: process.env.MLS_PHOTO_HOSTS,
    NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
    NEXT_PUBLIC_LIVE_URL: process.env.NEXT_PUBLIC_LIVE_URL,
    NEXT_PUBLIC_TURNSTILE_SITE_KEY: process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    NEXT_PUBLIC_SENTRY_DSN: process.env.NEXT_PUBLIC_SENTRY_DSN,
    NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE: process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE,
  },
  emptyStringAsUndefined: true,
  skipValidation: process.env.SKIP_ENV_VALIDATION === 'true',
});
