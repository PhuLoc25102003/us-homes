import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

export type FakeHome = Record<string, unknown> & { ListingKey: string };

/** Bản ghi `Property` đủ trường, `changes` ghi đè. */
export const fakeHome = (key: string, changes: Record<string, unknown> = {}): FakeHome => ({
  ListingKey: key,
  ModificationTimestamp: '2026-01-01T00:00:00Z',
  OriginalEntryTimestamp: '2025-12-01T00:00:00Z',
  StandardStatus: 'Active',
  PropertyType: 'Residential',
  PropertySubType: 'Single Family Residence',
  ListPrice: 500_000,
  BedroomsTotal: 3,
  BathroomsFull: 2,
  BathroomsHalf: 1,
  LivingArea: 1500,
  YearBuilt: 1998,
  AssociationFee: 600,
  AssociationFeeFrequency: 'Annually',
  StreetNumber: '100',
  StreetName: key,
  StreetSuffix: 'St',
  City: 'Austin',
  StateOrProvince: 'TX',
  PostalCode: '78701',
  Latitude: 30.27,
  Longitude: -97.74,
  PublicRemarks: 'Fake home for testing the MLS import.',
  ListOfficeName: 'Fake Realty',
  Media: [],
  ...changes,
});

/** Máy chủ RESO tối thiểu: token, lọc, xếp thứ tự và phân trang như thật, để test không ra mạng. */
export async function startFakeMls(port = 0) {
  const state = {
    homes: [] as FakeHome[],
    /** Số nhà tối đa mỗi trang, bất kể `$top`. */
    pageSize: 100,
    /** Lỗi trả cho các lần đọc kế tiếp, dùng xong thì hết. `null` là trả bình thường. */
    failures: [] as ({ status: number; retryAfter?: string } | null)[],
    /** Bộ lọc của từng lần đọc. */
    reads: [] as string[],
    tokenRequests: 0,
    /** Ghi đè link trang sau. */
    nextLink: null as string | null,
  };

  const matches = (home: FakeHome, filter: string) => {
    if (!filter) return true;
    const since = /^ModificationTimestamp ge (\S+)$/.exec(filter)?.[1];
    if (since) return Date.parse(String(home.ModificationTimestamp)) >= Date.parse(since);
    return filter
      .split(' or ')
      .some((part) => part === `ListingKey eq '${home.ListingKey.replaceAll("'", "''")}'`);
  };

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', origin);
    const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
      response
        .writeHead(status, { 'content-type': 'application/json', ...headers })
        .end(JSON.stringify(body));
    if (url.pathname === '/token') {
      state.tokenRequests += 1;
      json(200, { access_token: `token-${state.tokenRequests}`, expires_in: 3600 });
      return;
    }
    if (request.headers.authorization !== `Bearer token-${state.tokenRequests}`) {
      json(401, {});
      return;
    }
    const filter = url.searchParams.get('$filter') ?? '';
    state.reads.push(filter);
    const failure = state.failures.shift();
    if (failure) {
      const { status, retryAfter } = failure;
      json(status, {}, retryAfter === undefined ? {} : { 'retry-after': retryAfter });
      return;
    }
    const fields = (url.searchParams.get('$orderby') ?? '').split(',').filter(Boolean);
    const found = state.homes
      .filter((home) => matches(home, filter))
      .sort((a, b) => {
        const field = fields.find((name) => a[name] !== b[name]);
        return field ? (String(a[field]) < String(b[field]) ? -1 : 1) : 0;
      });
    const start = Number(url.searchParams.get('$skip') ?? 0);
    const end = start + state.pageSize;
    url.searchParams.set('$skip', String(end));
    json(200, {
      value: found.slice(start, end),
      ...(end < found.length && { '@odata.nextLink': state.nextLink ?? url.href }),
    });
  });
  await new Promise<void>((ready) => server.listen(port, '127.0.0.1', ready));
  const origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  return {
    state,
    origin,
    close: () => new Promise((done) => server.close(done)),
  };
}

// `npm run mls:fake -w @homes/api`: nguồn giả để thử ở máy local. Cách bật: `.env.example`.
if (import.meta.main) {
  const { state, origin } = await startFakeMls(4300);
  const streets = ['Barton', 'Congress', 'Guadalupe', 'Lamar', 'Rainey', 'Zilker'];
  const now = Date.now();
  state.homes = streets.map((street, index) =>
    fakeHome(street, {
      ListPrice: 450_000 + index * 95_000,
      BedroomsTotal: 2 + (index % 4),
      Latitude: 30.25 + index * 0.01,
      Longitude: -97.75 + index * 0.005,
      ModificationTimestamp: new Date(now - index * 60_000).toISOString(),
      OriginalEntryTimestamp: new Date(now - index * 86_400_000).toISOString(),
    }),
  );
  process.stdout.write(`MLS giả: ${origin}, ${state.homes.length} nhà\n`);
}
