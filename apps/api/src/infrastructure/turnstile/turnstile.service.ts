import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ERROR_CODES } from '@homes/shared';
import { AppError } from '../../common/errors/app-error';
import type { Env } from '../../config/env';

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

/** Chống bot cho form công khai. Không đặt `TURNSTILE_SECRET` thì bỏ qua (local, test). */
@Injectable()
export class TurnstileService {
  private readonly logger = new Logger(TurnstileService.name);
  private readonly secret: string;

  constructor(config: ConfigService<Env, true>) {
    this.secret = config.get('TURNSTILE_SECRET', { infer: true });
  }

  async assertHuman(token: string | undefined, ip: string): Promise<void> {
    if (!this.secret) return;
    const passed = token ? await this.verify(token, ip) : false;
    if (!passed) {
      throw new AppError(
        ERROR_CODES.BAD_REQUEST,
        'Bot check failed. Please try again.',
        HttpStatus.BAD_REQUEST,
      );
    }
  }

  private async verify(token: string, ip: string): Promise<boolean> {
    try {
      const response = await fetch(VERIFY_URL, {
        method: 'POST',
        body: new URLSearchParams({ secret: this.secret, response: token, remoteip: ip }),
        signal: AbortSignal.timeout(3_000),
      });
      const body = (await response.json()) as { success?: boolean };
      return body.success === true;
    } catch (error) {
      // Cloudflare lỗi thì chặn, tốt hơn là mở cửa cho bot.
      this.logger.error(error);
      return false;
    }
  }
}
