import { setTimeout as sleep } from 'node:timers/promises';
import { z } from 'zod';
import type { Env } from '../../config/env';

const TIMEOUT_MS = 30_000;
const MAX_TRIES = 3;
/** Máy chủ bảo chờ lâu hơn mức này thì dừng, lượt sau chạy tiếp từ mốc đã lưu. */
const MAX_WAIT_MS = 60_000;
/** Xin token mới trước khi token cũ hết hạn. */
const TOKEN_MARGIN_MS = 60_000;
const PAGE_SIZE = 100;
/** Số mã nhà trong một câu lọc, để URL không quá dài. */
const KEYS_PER_REQUEST = 20;

const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.coerce.number().positive().default(3600),
});
const pageSchema = z.object({
  value: z.array(z.unknown()),
  '@odata.nextLink': z.string().optional(),
});

export type MlsConnection = Pick<
  Env,
  'MLS_API_URL' | 'MLS_TOKEN_URL' | 'MLS_CLIENT_ID' | 'MLS_CLIENT_SECRET'
>;

/** Lời báo lỗi không chứa token hay khoá, nên lưu và ghi log được. */
export class MlsFeedError extends Error {}

const quote = (key: string) => `'${key.replaceAll("'", "''")}'`;

/** Đọc bảng `Property` của một MLS theo chuẩn RESO Web API (OData). Chỉ đọc, không ghi ngược. */
export class ResoClient {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(private readonly connection: MlsConnection) {}

  /** Nhà đổi từ `since`, cũ trước. Dùng `ge` để không sót nhà cùng mốc khi lượt trước dừng giữa trang. */
  changedSince(since: Date | null) {
    return this.pages({
      ...(since && { $filter: `ModificationTimestamp ge ${since.toISOString()}` }),
      $orderby: 'ModificationTimestamp,ListingKey',
      $expand: 'Media',
    });
  }

  /** Mọi nhà trong nguồn, chỉ đủ trường để biết còn được hiện hay không. */
  allKeys() {
    return this.pages({
      $select:
        'ListingKey,StandardStatus,PropertyType,PropertySubType,InternetEntireListingDisplayYN,InternetAddressDisplayYN',
      $orderby: 'ListingKey',
    });
  }

  async *byKeys(keys: string[]) {
    for (let start = 0; start < keys.length; start += KEYS_PER_REQUEST) {
      const chunk = keys.slice(start, start + KEYS_PER_REQUEST);
      yield* this.pages({
        $filter: chunk.map((key) => `ListingKey eq ${quote(key)}`).join(' or '),
        $expand: 'Media',
      });
    }
  }

  private async *pages(query: Record<string, string>): AsyncGenerator<unknown[]> {
    const search = new URLSearchParams({ ...query, $top: String(PAGE_SIZE) });
    // `+` là khoảng trắng của form; nhiều máy chủ OData chỉ hiểu `%20`.
    const base = this.connection.MLS_API_URL.replace(/\/+$/, '');
    let url: string | null = `${base}/Property?${search.toString().replaceAll('+', '%20')}`;
    while (url) {
      const page = pageSchema.safeParse(await this.get(url));
      if (!page.success) throw new MlsFeedError('MLS trả về dữ liệu không đúng dạng OData');
      yield page.data.value;
      url = this.nextUrl(url, page.data['@odata.nextLink']);
    }
  }

  /** Link trang sau do máy chủ đưa. Chỉ theo khi cùng origin, để token không gửi đi nơi khác. */
  private nextUrl(current: string, link: string | undefined): string | null {
    if (!link) return null;
    const next = new URL(link, current);
    if (next.origin !== new URL(this.connection.MLS_API_URL).origin) {
      throw new MlsFeedError(`Trang sau nằm ở máy chủ lạ: ${next.origin}`);
    }
    if (next.href === current) throw new MlsFeedError('Trang sau trùng trang hiện tại');
    return next.href;
  }

  private async get(url: string): Promise<unknown> {
    for (let attempt = 1; ; attempt += 1) {
      const isLast = attempt === MAX_TRIES;
      const response = await this.request(url, {
        headers: { accept: 'application/json', authorization: `Bearer ${await this.getToken()}` },
      }).catch((error: unknown) => {
        if (isLast) throw error;
        return null;
      });
      if (response?.ok) return response.json().catch(() => null);
      if (response) {
        await response.body?.cancel();
        const isTemporary = response.status === 429 || response.status >= 500;
        // Token bị thu hồi sớm: xin lại đúng một lần.
        const isStaleToken = response.status === 401 && attempt === 1 && this.token !== null;
        if (isStaleToken) this.token = null;
        if (isLast || !(isTemporary || isStaleToken)) {
          throw new MlsFeedError(`MLS trả về HTTP ${response.status}`);
        }
        if (isStaleToken) continue;
      }
      await sleep(waitMs(response?.headers.get('retry-after') ?? null, attempt));
    }
  }

  private async getToken(): Promise<string> {
    const { MLS_TOKEN_URL, MLS_CLIENT_ID, MLS_CLIENT_SECRET } = this.connection;
    if (!MLS_TOKEN_URL) return MLS_CLIENT_SECRET;
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    const response = await this.request(MLS_TOKEN_URL, {
      method: 'POST',
      body: new URLSearchParams({
        grant_type: 'client_credentials',
        client_id: MLS_CLIENT_ID,
        client_secret: MLS_CLIENT_SECRET,
        scope: 'api',
      }),
    });
    const parsed = tokenSchema.safeParse(await response.json().catch(() => null));
    if (!response.ok || !parsed.success) {
      throw new MlsFeedError(`Không lấy được token của MLS: HTTP ${response.status}`);
    }
    const { access_token: value, expires_in: seconds } = parsed.data;
    this.token = { value, expiresAt: Date.now() + seconds * 1000 - TOKEN_MARGIN_MS };
    return value;
  }

  /** Không tự theo chuyển hướng, vì đích có thể là máy chủ khác. */
  private async request(url: string, init: RequestInit): Promise<Response> {
    try {
      return await fetch(url, {
        ...init,
        redirect: 'error',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.name : 'Error';
      throw new MlsFeedError(`Không gọi được MLS (${reason})`);
    }
  }
}

/** `Retry-After` là số giây hoặc một thời điểm. Không có thì chờ 1, 2 giây. */
function waitMs(retryAfter: string | null, attempt: number): number {
  if (retryAfter === null) return 1000 * attempt;
  const seconds = Number(retryAfter);
  const wait = Number.isFinite(seconds) ? seconds * 1000 : Date.parse(retryAfter) - Date.now();
  if (wait > MAX_WAIT_MS) throw new MlsFeedError('MLS yêu cầu chờ lâu, để lượt sau');
  return Number.isNaN(wait) ? 1000 * attempt : Math.max(wait, 0);
}
