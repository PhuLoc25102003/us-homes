import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '../../config/env';

const TIMEOUT_MS = 8_000;

const responseSchema = z.object({
  result: z.object({
    addressMatches: z.array(
      z.object({
        coordinates: z.object({ x: z.number(), y: z.number() }),
        addressComponents: z.object({ state: z.string() }),
      }),
    ),
  }),
});

export interface PostalAddress {
  addressLine: string;
  city: string;
  state: string;
  postalCode: string;
}

export interface GeoPoint {
  latitude: number;
  longitude: number;
}

/** Tìm toạ độ của địa chỉ Mỹ bằng dịch vụ miễn phí của US Census, không cần khoá. */
@Injectable()
export class GeocodingService {
  private readonly logger = new Logger(GeocodingService.name);
  private readonly url: string;

  constructor(config: ConfigService<Env, true>) {
    this.url = config.get('GEOCODER_URL', { infer: true });
  }

  /** `null` khi không tìm ra, dịch vụ lỗi hoặc đã tắt: người dùng tự nhập toạ độ. */
  async locate(address: PostalAddress): Promise<GeoPoint | null> {
    if (!this.url) return null;
    const { addressLine, city, state, postalCode } = address;
    const query = new URLSearchParams({
      address: `${addressLine}, ${city}, ${state} ${postalCode}`,
      benchmark: 'Public_AR_Current',
      format: 'json',
    });
    try {
      const response = await fetch(`${this.url}?${query}`, {
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      const { result } = responseSchema.parse(await response.json());
      const match = result.addressMatches.find((item) => item.addressComponents.state === state);
      return match ? { latitude: match.coordinates.y, longitude: match.coordinates.x } : null;
    } catch (error) {
      this.logger.warn(error);
      return null;
    }
  }
}
