import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ok } from '../../common/base/pagination';
import type { Env } from '../../config/env';
import { BrokeragesRepository, type SiteBrokerage } from './brokerages.repository';

@Injectable()
export class BrokeragesService {
  constructor(
    private readonly brokerages: BrokeragesRepository,
    private readonly config: ConfigService<Env, true>,
  ) {}

  /**
   * Công ty đứng tên trang web: theo `SITE_BROKERAGE_ID`, hoặc công ty duy nhất trong database.
   * Có nhiều công ty mà chưa cấu hình thì trả `null`, không đoán, để dữ liệu khách không gửi nhầm.
   */
  async findSite(): Promise<SiteBrokerage | null> {
    const id = this.config.get('SITE_BROKERAGE_ID', { infer: true }) || undefined;
    const [first, second] = await this.brokerages.find(id, 2);
    return first && !second ? first : null;
  }

  async getSite() {
    const site = await this.findSite();
    if (!site) return ok(null);
    const { id: _id, ...brokerage } = site;
    return ok(brokerage);
  }
}
