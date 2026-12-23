import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { WebCacheTag } from '@homes/shared';
import type { Env } from '../../config/env';

const TIMEOUT_MS = 3_000;

/**
 * Báo web dựng lại trang công khai khi dữ liệu đổi. Chưa cấu hình hoặc web không trả lời thì bỏ
 * qua: trang tự làm mới theo `revalidate`, tối đa 5 phút.
 */
@Injectable()
export class WebCacheService {
  private readonly logger = new Logger(WebCacheService.name);
  private readonly url: string;
  private readonly secret: string;

  constructor(config: ConfigService<Env, true>) {
    this.url = config.get('WEB_REVALIDATE_URL', { infer: true });
    this.secret = config.get('REVALIDATE_SECRET', { infer: true });
  }

  async refresh(tags: WebCacheTag[]): Promise<void> {
    if (!this.url || !this.secret) return;
    try {
      const response = await fetch(this.url, {
        method: 'POST',
        headers: { authorization: `Bearer ${this.secret}`, 'content-type': 'application/json' },
        body: JSON.stringify({ tags }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (!response.ok) this.logger.warn(`Web không làm mới cache: HTTP ${response.status}`);
    } catch (error) {
      this.logger.warn(error);
    }
  }
}
