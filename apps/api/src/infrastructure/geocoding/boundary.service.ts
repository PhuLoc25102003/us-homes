import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ListingBoundaryQuery, MultiPolygonCoordinates } from '@homes/shared';
import { z } from 'zod';
import type { Env } from '../../config/env';

const TIMEOUT_MS = 8_000;
/** Ranh giới gần như không đổi, nên giữ trong bộ nhớ để không hỏi lại Census. */
const MAX_CACHED = 300;

const STATE_LAYER = 'State_County/MapServer/0';
const ZIP_LAYER = 'PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1';
/** Thành phố có chính quyền riêng, rồi tới khu dân cư chỉ có tên. */
const CITY_LAYERS = [
  'Places_CouSub_ConCity_SubMCD/MapServer/4',
  'Places_CouSub_ConCity_SubMCD/MapServer/5',
];

/** Mã số bang của Census, vì lớp thành phố không có mã hai chữ. */
const STATE_FIPS: Record<string, string> = {
  AL: '01',
  AK: '02',
  AZ: '04',
  AR: '05',
  CA: '06',
  CO: '08',
  CT: '09',
  DE: '10',
  DC: '11',
  FL: '12',
  GA: '13',
  HI: '15',
  ID: '16',
  IL: '17',
  IN: '18',
  IA: '19',
  KS: '20',
  KY: '21',
  LA: '22',
  ME: '23',
  MD: '24',
  MA: '25',
  MI: '26',
  MN: '27',
  MS: '28',
  MO: '29',
  MT: '30',
  NE: '31',
  NV: '32',
  NH: '33',
  NJ: '34',
  NM: '35',
  NY: '36',
  NC: '37',
  ND: '38',
  OH: '39',
  OK: '40',
  OR: '41',
  PA: '42',
  RI: '44',
  SC: '45',
  SD: '46',
  TN: '47',
  TX: '48',
  UT: '49',
  VT: '50',
  VA: '51',
  WA: '53',
  WV: '54',
  WI: '55',
  WY: '56',
};

const ringsSchema = z.array(z.array(z.array(z.number())));
const responseSchema = z.object({
  features: z.array(
    z.object({
      geometry: z.discriminatedUnion('type', [
        z.object({ type: z.literal('Polygon'), coordinates: ringsSchema }),
        z.object({ type: z.literal('MultiPolygon'), coordinates: z.array(ringsSchema) }),
      ]),
    }),
  ),
});

/** Giá trị trong câu điều kiện của ArcGIS: dấu nháy đơn phải viết hai lần. */
const quote = (value: string) => `'${value.replaceAll("'", "''")}'`;

/** Lớp cần hỏi, điều kiện, và độ được phép lệch (độ kinh vĩ): nơi càng rộng thì vẽ càng thưa điểm. */
function lookupsOf({ state, city, zip }: ListingBoundaryQuery) {
  if (zip) return [{ layer: ZIP_LAYER, where: `ZCTA5=${quote(zip)}`, tolerance: 0.0005 }];
  const fips = state ? STATE_FIPS[state] : undefined;
  if (!state || !fips) return [];
  if (!city) return [{ layer: STATE_LAYER, where: `STUSAB=${quote(state)}`, tolerance: 0.01 }];
  const where = `UPPER(BASENAME)=${quote(city.toUpperCase())} AND STATE=${quote(fips)}`;
  return CITY_LAYERS.map((layer) => ({ layer, where, tolerance: 0.0005 }));
}

/** Ranh giới bang, thành phố, ZIP từ TIGERweb của US Census: miễn phí, không cần khoá. */
@Injectable()
export class BoundaryService {
  private readonly logger = new Logger(BoundaryService.name);
  private readonly url: string;
  private readonly cache = new Map<string, MultiPolygonCoordinates | null>();

  constructor(config: ConfigService<Env, true>) {
    this.url = config.get('BOUNDARY_URL', { infer: true });
  }

  /** `null` khi không có ranh giới, dịch vụ lỗi hoặc đã tắt: bản đồ vẫn dùng được, chỉ thiếu đường viền. */
  async find(place: ListingBoundaryQuery): Promise<MultiPolygonCoordinates | null> {
    const lookups = this.url ? lookupsOf(place) : [];
    const key = lookups.map(({ where }) => where).join();
    if (!key) return null;
    const cached = this.cache.get(key);
    if (cached !== undefined) return cached;
    try {
      let found: MultiPolygonCoordinates | null = null;
      for (const lookup of lookups) {
        found = await this.query(lookup);
        if (found) break;
      }
      const [oldest] = this.cache.keys();
      if (this.cache.size >= MAX_CACHED && oldest !== undefined) this.cache.delete(oldest);
      this.cache.set(key, found);
      return found;
    } catch (error) {
      this.logger.warn(error);
      return null;
    }
  }

  private async query({ layer, where, tolerance }: ReturnType<typeof lookupsOf>[number]) {
    const query = new URLSearchParams({
      where,
      returnGeometry: 'true',
      outSR: '4326',
      geometryPrecision: '4',
      maxAllowableOffset: String(tolerance),
      f: 'geojson',
    });
    const response = await fetch(`${this.url}/${layer}/query?${query}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    const { features } = responseSchema.parse(await response.json());
    const areas = features.flatMap(({ geometry }) =>
      geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates,
    );
    return areas.length > 0 ? areas : null;
  }
}
