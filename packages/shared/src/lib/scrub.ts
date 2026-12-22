/**
 * Bỏ dữ liệu cá nhân khỏi những gì gửi cho công cụ theo dõi lỗi. SDK đã được cấu hình để không
 * tự thu thập; đây là lớp chặn cuối cho phần lọt qua câu lỗi, URL và log.
 */
export const SCRUBBED = '[redacted]';

/**
 * `dataCollection` của Sentry: không thu thập gì về người dùng. Hai app gắn thêm
 * `satisfies ExhaustiveDataCollection`, nên khi thư viện có loại mới thì typecheck báo để chọn lại.
 */
export const COLLECT_NOTHING = {
  userInfo: false,
  cookies: false,
  httpHeaders: { request: false, response: false },
  httpBodies: [],
  urlQueryParams: false,
  graphQL: { document: false, variables: false },
  genAI: { inputs: false, outputs: false },
  mcp: { inputs: false, outputs: false },
  databaseQueryData: false,
  queues: false,
  stackFrameVariables: false,
  frameContextLines: 5,
};

/** So với từng từ trong tên trường: `contactEmail`, `http.request.header.cookie`, `url.query`. */
const SENSITIVE_WORDS = new Set([
  'authorization',
  'body',
  'cookie',
  'cookies',
  'email',
  'emails',
  'ip',
  'password',
  'phone',
  'query',
  'secret',
  'token',
  'tokens',
]);
/** Câu SQL đã tách tham số, cần để biết truy vấn nào chậm. */
const SAFE_KEYS = new Set(['db.query.text', 'db.query.summary']);
const MAX_DEPTH = 12;

const EMAIL = /[\w.!#$&'*+/=?^`{|}~%-]{1,64}(?:@|%40)[\w-]+(?:\.[\w-]+)+/gi;
const PHONE =
  /(?<![\w-])(?:\+?1[\s.-]?)?(?:\([2-9]\d{2}\)\s?|[2-9]\d{2}[\s.-]?)[2-9]\d{2}[\s.-]?\d{4}(?![\w-])/g;
/** Bỏ cả chuỗi truy vấn: link trong mail có mã đăng nhập, ô tìm kiếm có thể có tên người. */
const QUERY_STRING = /\?[^\s"'<>()?]*=[^\s"'<>()]*/g;
/** Prisma in toàn bộ dữ liệu của lệnh ghi vào giữa câu lỗi. Giữ tên lệnh và dòng lý do cuối. */
const PRISMA_INVOCATION = /(?:^\s+)?(Invalid `[^`]+` invocation)[\s\S]*\n([^\n]*)$/;

export function scrubText(text: string): string {
  return text
    .trimEnd()
    .replace(PRISMA_INVOCATION, '$1: $2')
    .replace(QUERY_STRING, '')
    .replace(EMAIL, SCRUBBED)
    .replace(PHONE, SCRUBBED);
}

function isSensitiveKey(key: string): boolean {
  if (SAFE_KEYS.has(key)) return false;
  return key
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .split(/[^a-z]+/)
    .some((word) => SENSITIVE_WORDS.has(word));
}

/** Trả bản sao đã lọc ở mọi cấp, giữ nguyên hình dạng để dùng được cho mọi loại gói tin. */
export function scrub<T>(value: T, depth = 0): T {
  if (typeof value === 'string') return scrubText(value) as T;
  if (typeof value !== 'object' || value === null) return value;
  if (depth >= MAX_DEPTH) return SCRUBBED as T;
  if (Array.isArray(value)) return value.map((item: unknown) => scrub(item, depth + 1)) as T;
  return Object.fromEntries(
    Object.entries(value).map(([key, item]) => [
      key,
      isSensitiveKey(key) ? SCRUBBED : scrub<unknown>(item, depth + 1),
    ]),
  ) as T;
}
