import { resolve } from 'node:path';
import { FEATURE_FLAGS, OWN_LISTING_SOURCES } from '@homes/shared';
import { z } from 'zod';

/** Mailpit trong docker-compose. */
const LOCAL_SMTP_URL = 'smtp://localhost:1025';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  DATABASE_URL: z.string().min(1),
  /** Ký cookie phiên và link trong mail, mã hoá khoá xác thực hai lớp. Đổi giá trị này xem docs/08-deploy.md. */
  AUTH_SECRET: z.string().min(32),
  CORS_ORIGINS: z.string().min(1).default('http://localhost:3000'),
  /** Bắt nhân viên bật xác thực hai lớp. Chỉ tắt ở máy local và E2E. */
  STAFF_MFA_REQUIRED: z.stringbool().default(true),
  /** Chỉ `prisma/seed.ts` đọc: mật khẩu của tài khoản mẫu khi database không ở máy này. */
  SEED_PASSWORD: z.string().default(''),
  /**
   * IP hoặc CIDR của proxy đứng trước API, hoặc số tầng proxy khi IP của proxy thay đổi liên tục.
   * Thiếu thì rate limit gộp mọi người vào IP của proxy.
   */
  TRUSTED_PROXIES: z.string().default(''),
  SESSION_COOKIE_SAME_SITE: z.enum(['lax', 'strict', 'none']).default('lax'),
  SESSION_COOKIE_DOMAIN: z.string().optional(),
  /**
   * Số request mỗi phút cho một người dùng và cho một IP chưa đăng nhập. IP cao hơn vì nhiều khách
   * có thể dùng chung, kể cả server render trang công khai.
   */
  RATE_LIMIT_USER_PER_MINUTE: z.coerce.number().int().min(1).default(100),
  RATE_LIMIT_GUEST_PER_MINUTE: z.coerce.number().int().min(1).default(300),
  /** Số lần đăng ký mỗi phút cho một IP. */
  RATE_LIMIT_REGISTER_PER_MINUTE: z.coerce.number().int().min(1).default(3),
  /** Số lần thử đăng nhập mỗi phút cho một IP, tính chung mọi email. Mỗi email vẫn tối đa 5 lần. */
  RATE_LIMIT_LOGIN_PER_MINUTE: z.coerce.number().int().min(1).default(20),
  /** Upstash Redis REST, dùng chung bộ đếm rate limit giữa các instance. Để trống thì đếm trong bộ nhớ. */
  UPSTASH_REDIS_REST_URL: z
    .string()
    .trim()
    .pipe(z.union([z.literal(''), z.url()]))
    .default(''),
  UPSTASH_REDIS_REST_TOKEN: z.string().trim().default(''),
  /** Origin công khai của API, để Google và Apple gọi về `/api/v1/auth/oauth/<nơi>/callback`. */
  API_PUBLIC_URL: z.url().default('http://localhost:4000'),
  /** Đăng nhập bằng Google. Thiếu một trong hai thì tắt. */
  GOOGLE_CLIENT_ID: z.string().trim().default(''),
  GOOGLE_CLIENT_SECRET: z.string().trim().default(''),
  /** Đăng nhập bằng Apple (`APPLE_CLIENT_ID` là Services ID). Thiếu một trong bốn thì tắt. */
  APPLE_CLIENT_ID: z.string().trim().default(''),
  APPLE_TEAM_ID: z.string().trim().default(''),
  APPLE_KEY_ID: z.string().trim().default(''),
  /** Nội dung file `.p8`, xuống dòng viết là `\n`. */
  APPLE_PRIVATE_KEY: z.string().trim().default(''),
  /** Cloudflare Turnstile secret. Để trống thì không kiểm token chống bot. */
  TURNSTILE_SECRET: z.string().trim().default(''),
  /** `id` của công ty môi giới đứng tên trang. Để trống khi database chỉ có một công ty. */
  SITE_BROKERAGE_ID: z.string().trim().default(''),
  /** Dịch vụ tìm toạ độ theo địa chỉ (US Census, miễn phí). Để trống thì tắt. */
  GEOCODER_URL: z
    .union([z.literal(''), z.url()])
    .default('https://geocoding.geo.census.gov/geocoder/locations/onelineaddress'),
  /** Dịch vụ ranh giới bang, thành phố, ZIP (US Census TIGERweb, miễn phí). Để trống thì tắt. */
  BOUNDARY_URL: z
    .union([z.literal(''), z.url()])
    .default('https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb'),
  /** Địa chỉ web nhận lệnh làm mới trang công khai, dạng `https://.../api/revalidate`. */
  WEB_REVALIDATE_URL: z.union([z.literal(''), z.url()]).default(''),
  /** Cùng giá trị với biến `REVALIDATE_SECRET` của web. */
  REVALIDATE_SECRET: z.union([z.literal(''), z.string().min(32)]).default(''),
  /** Máy chủ gửi mail. Production dùng Resend: `smtps://resend:<API key>@smtp.resend.com:2465`. */
  SMTP_URL: z.url({ protocol: /^smtps?$/ }).default(LOCAL_SMTP_URL),
  MAIL_FROM: z.string().trim().min(3).default('Homes <no-reply@localhost>'),
  /**
   * Địa chỉ bưu điện của công ty, bắt buộc có trong email báo nhà mới (CAN-SPAM). Để trống thì
   * không gửi loại email này.
   */
  MAIL_POSTAL_ADDRESS: z.string().trim().default(''),
  /**
   * Kho ảnh S3-compatible (Cloudflare R2, AWS S3). Đủ năm biến không có mặc định thì bật. Mỗi môi
   * trường một bucket riêng: việc dọn file xoá mọi ảnh mà database của môi trường đó không biết.
   */
  STORAGE_ENDPOINT: z.union([z.literal(''), z.url()]).default(''),
  STORAGE_REGION: z.string().trim().min(1).default('auto'),
  STORAGE_BUCKET: z.string().trim().default(''),
  STORAGE_ACCESS_KEY_ID: z.string().trim().default(''),
  STORAGE_SECRET_ACCESS_KEY: z.string().trim().default(''),
  /** Tên miền công khai của bucket, không có `/` ở cuối. */
  STORAGE_PUBLIC_URL: z
    .union([z.literal(''), z.url()])
    .default('')
    .transform((url) => url.replace(/\/+$/, '')),
  /** Không có kho S3 thì lưu ảnh vào thư mục này. Trống ở production là tắt tải ảnh. */
  STORAGE_LOCAL_DIR: z.string().trim().default(''),
  /** Theo dõi lỗi. Để trống thì SDK không khởi động và không gọi mạng. */
  SENTRY_DSN: z.union([z.literal(''), z.url()]).default(''),
  /** Tỉ lệ request được ghi trace, từ 0 tới 1. Trống: 10% ở production, tất cả ở nơi khác. */
  SENTRY_TRACES_SAMPLE_RATE: z
    .string()
    .trim()
    .transform((value) => (value ? Number(value) : undefined))
    .pipe(z.number().min(0).max(1).optional())
    .optional(),
  /** Tính năng đang bật, cách nhau bằng dấu phẩy. Tên lạ thì API không khởi động. */
  FEATURE_FLAGS: z
    .string()
    .default('')
    .transform(parseList)
    .pipe(z.array(z.enum(FEATURE_FLAGS))),
  /**
   * Nhập nhà từ MLS qua RESO Web API. `MLS_SOURCE` là tên MLS, hiện ở trang nhà và là khoá của dữ
   * liệu: đổi tên là thành nguồn khác. Trống thì tắt.
   */
  MLS_SOURCE: z
    .string()
    .trim()
    .max(60)
    .refine(
      (source) => !OWN_LISTING_SOURCES.includes(source.toLowerCase()),
      'tên này dành cho nhà tự nhập',
    )
    .default(''),
  /** Địa chỉ gốc của dịch vụ OData, phần đứng trước `/Property`. */
  MLS_API_URL: z.union([z.literal(''), z.url()]).default(''),
  /** Nơi đổi `MLS_CLIENT_ID` và `MLS_CLIENT_SECRET` lấy token. Trống thì `MLS_CLIENT_SECRET` là token. */
  MLS_TOKEN_URL: z.union([z.literal(''), z.url()]).default(''),
  MLS_CLIENT_ID: z.string().trim().default(''),
  MLS_CLIENT_SECRET: z.string().trim().default(''),
  /** Tên miền ảnh của MLS, cùng giá trị ở web. Ảnh từ nơi khác bị bỏ, vì web không hiện được. */
  MLS_PHOTO_HOSTS: z.string().default('').transform(parseList),
  /** Hợp đồng có cho nêu nhà của MLS trong email gửi khách không. */
  MLS_EMAILS_ALLOWED: z.stringbool().default(false),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).default('info'),
});

export type Env = z.infer<typeof envSchema>;

/** Chạy khi khởi động: thiếu hoặc sai biến môi trường thì app dừng ngay. */
export function validateEnv(config: Record<string, unknown>): Env {
  const result = envSchema.safeParse(config);
  if (config.NODE_ENV === 'production' && !(config.SMTP_URL && config.MAIL_FROM)) {
    // Thiếu thì không ai xác minh được email, tức là không ai đăng ký được.
    throw new Error(
      'Biến môi trường không hợp lệ:\n  - SMTP_URL, MAIL_FROM: bắt buộc ở production',
    );
  }
  if (result.success && result.data.MLS_SOURCE) {
    const { MLS_API_URL, MLS_CLIENT_SECRET, MLS_TOKEN_URL, MLS_CLIENT_ID } = result.data;
    if (!MLS_API_URL || !MLS_CLIENT_SECRET || (MLS_TOKEN_URL && !MLS_CLIENT_ID)) {
      throw new Error(
        'Biến môi trường không hợp lệ:\n  - MLS_API_URL, MLS_CLIENT_SECRET (và MLS_CLIENT_ID khi có MLS_TOKEN_URL): bắt buộc khi có MLS_SOURCE',
      );
    }
  }
  if (!result.success) {
    const problems = result.error.issues
      .map((issue) => `  - ${issue.path.join('.')}: ${issue.message}`)
      .join('\n');
    throw new Error(`Biến môi trường không hợp lệ:\n${problems}`);
  }
  return result.data;
}

function parseList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Thư mục ảnh ở máy local, `null` khi dùng kho S3 hoặc khi production không khai báo thư mục. */
export function localPhotoDir(
  env: Pick<Env, 'NODE_ENV' | 'STORAGE_BUCKET' | 'STORAGE_LOCAL_DIR'>,
): string | null {
  if (env.STORAGE_BUCKET) return null;
  const dir = env.STORAGE_LOCAL_DIR || (env.NODE_ENV === 'production' ? '' : 'uploads');
  return dir ? resolve(dir) : null;
}

export function parseCorsOrigins(value: string): string[] {
  return parseList(value);
}

/**
 * Không có proxy thì trả `false`, để Fastify bỏ qua header `X-Forwarded-For`.
 * Một số nguyên dương là số tầng proxy, ví dụ `2` cho Vercel rồi Render.
 */
export type TrustProxy = string[] | ((address: string, hop: number) => boolean) | false;

export function parseTrustedProxies(value: string): TrustProxy {
  if (/^\s*[1-9]\d*\s*$/.test(value)) {
    // Giống cách proxy-addr hiểu một con số: tin các tầng gần API nhất.
    const hops = Number(value);
    return (_address, hop) => hop < hops;
  }
  const proxies = parseList(value);
  return proxies.length > 0 ? proxies : false;
}
