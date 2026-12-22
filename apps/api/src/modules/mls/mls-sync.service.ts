import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Cron } from '@nestjs/schedule';
import type { Env } from '../../config/env';
import { GeocodingService } from '../../infrastructure/geocoding/geocoding.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { BrokeragesService } from '../brokerages/brokerages.service';
import { FeatureFlagsService } from '../feature-flags/feature-flags.service';
import { ListingsRepository } from '../listings/listings.repository';
import { isDataError, MlsSyncRepository, type KnownHome } from './mls-sync.repository';
import { MlsFeedError, ResoClient } from './reso-client';
import { isOnMarket, readHeader, toHome, type RecordHeader } from './reso-mapping';

const CRON = '*/15 * * * *';
/** Dài hơn một lần gọi MLS chậm nhất, kể cả lúc thử lại. Máy chết thì nơi khác chạy tiếp sau mốc này. */
const LEASE_MS = 10 * 60_000;
const RENEW_AFTER_MS = 60_000;
/** Ngắn hơn một ngày để giờ đối chiếu không lùi dần. */
const RECONCILE_EVERY_MS = 23 * 60 * 60_000;
/** Nguồn bỗng thiếu nhiều nhà hơn mức này thì nghi nguồn hỏng, không ẩn hàng loạt. */
const MAX_GONE = { count: 10, share: 0.5 };

interface Run {
  source: string;
  id: string;
  client: ResoClient;
  brokerageId: string | null;
  photoHosts: string[];
  renewedAt: number;
  /** Số nhà đã thêm, sửa hoặc ẩn. */
  changed: number;
}

/** Lấy nhà từ MLS: mỗi 15 phút đọc phần vừa đổi, mỗi ngày đối chiếu toàn bộ mã nhà một lần. */
@Injectable()
export class MlsSyncService {
  private readonly logger = new Logger(MlsSyncService.name);

  constructor(
    private readonly sync: MlsSyncRepository,
    private readonly listings: ListingsRepository,
    private readonly brokerages: BrokeragesService,
    private readonly geocoding: GeocodingService,
    private readonly webCache: WebCacheService,
    private readonly flags: FeatureFlagsService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Cron(CRON, { timeZone: 'UTC', waitForCompletion: true })
  async runScheduled(): Promise<void> {
    if (this.config.get('NODE_ENV', { infer: true }) === 'test') return;
    await this.run(new Date());
  }

  /** Số nhà đã đổi, `null` khi chưa bật hoặc máy chủ khác đang chạy. Lỗi được lưu lại, không ném ra. */
  async run(now: Date): Promise<number | null> {
    const source = this.config.get('MLS_SOURCE', { infer: true });
    if (!source || !this.flags.isOn('mlsImport')) return null;
    const id = randomUUID();
    let run: Run | null = null;
    let failure: string | null = null;
    try {
      const progress = await this.sync.claim(source, id, now, new Date(Date.now() + LEASE_MS));
      if (!progress) return null;
      run = {
        source,
        id,
        client: new ResoClient({
          MLS_API_URL: this.config.get('MLS_API_URL', { infer: true }),
          MLS_TOKEN_URL: this.config.get('MLS_TOKEN_URL', { infer: true }),
          MLS_CLIENT_ID: this.config.get('MLS_CLIENT_ID', { infer: true }),
          MLS_CLIENT_SECRET: this.config.get('MLS_CLIENT_SECRET', { infer: true }),
        }),
        // Khách hỏi nhà của MLS thì tin về công ty đứng tên trang.
        brokerageId: (await this.brokerages.findSite())?.id ?? null,
        photoHosts: this.config.get('MLS_PHOTO_HOSTS', { infer: true }),
        renewedAt: Date.now(),
        changed: 0,
      };
      await this.importChanges(run, progress.modifiedSince);
      const { reconciledAt } = progress;
      if (!reconciledAt || now.getTime() - reconciledAt.getTime() >= RECONCILE_EVERY_MS) {
        await this.reconcile(run);
        await this.advance(run, { reconciledAt: now });
      }
      this.logger.log(`Đồng bộ ${source}: ${run.changed} nhà đổi`);
    } catch (error) {
      failure = error instanceof MlsFeedError ? error.message : 'Lỗi trong hệ thống, xem log';
      this.logger.error(`Đồng bộ ${source} dừng giữa chừng: ${failure}`, error);
    }
    await this.finish(source, id, now, failure);
    // Một lần cho cả lượt, kể cả khi lượt dừng giữa chừng.
    if (run && run.changed > 0) await this.webCache.refresh(['listings']);
    return run?.changed ?? 0;
  }

  private async finish(source: string, id: string, now: Date, failure: string | null) {
    try {
      await this.sync.finish(source, id, now, failure);
    } catch (error) {
      // Khoá tự hết hạn.
      this.logger.error(`Không lưu được kết quả đồng bộ ${source}`, error);
    }
  }

  /** Lưu mốc sau mỗi trang: dừng ở đâu thì lần sau đọc tiếp từ đó. */
  private async importChanges(run: Run, since: Date | null): Promise<void> {
    let mark = since;
    for await (const records of run.client.changedSince(since)) {
      await this.importRecords(run, records);
      for (const record of records) {
        const modifiedAt = readHeader(record)?.modifiedAt;
        if (modifiedAt && (!mark || modifiedAt > mark)) mark = modifiedAt;
      }
      await this.advance(run, { modifiedSince: mark });
    }
  }

  /** Bắt những gì lần đọc tăng dần không thấy: nhà bị xoá khỏi nguồn, nhà lần trước nhập hỏng. */
  private async reconcile(run: Run): Promise<void> {
    const inFeed = new Set<string>();
    let total = 0;
    for await (const records of run.client.allKeys()) {
      total += records.length;
      for (const record of records) {
        const header = readHeader(record);
        if (header && isOnMarket(header)) inFeed.add(header.key);
      }
      await this.keepLease(run);
    }
    const ours = await this.sync.onMarket(run.source);
    const gone = new Set([...ours.keys()].filter((key) => !inFeed.has(key)));
    const missing = [...inFeed].filter((key) => !ours.has(key));
    const isSuspicious = gone.size > MAX_GONE.count && gone.size > ours.size * MAX_GONE.share;
    if (isSuspicious || (total === 0 && ours.size > 0)) {
      throw new MlsFeedError(`Nguồn thiếu ${gone.size} trên ${ours.size} nhà, không ẩn hàng loạt`);
    }
    // Hỏi lại từng mã trước khi ẩn: danh sách có thể lệch khi nguồn đổi giữa lúc đang đọc.
    for await (const records of run.client.byKeys([...gone, ...missing])) {
      await this.importRecords(run, records, true);
      for (const record of records) gone.delete(readHeader(record)?.key ?? '');
    }
    for (const key of gone) {
      const id = ours.get(key);
      if (!id) continue;
      await this.keepLease(run);
      await this.listings.update(id, { status: 'off_market' });
      run.changed += 1;
    }
  }

  /** `force` là ghi cả khi nguồn không báo có thay đổi. */
  private async importRecords(run: Run, records: unknown[], force = false): Promise<void> {
    const headers = records.map((record) => ({ record, header: readHeader(record) }));
    const keys = headers.flatMap(({ header }) => header?.key ?? []);
    const known = await this.sync.findKnown(run.source, keys);
    for (const { record, header } of headers) {
      if (!header) {
        this.logger.warn('Bỏ qua một nhà không có ListingKey');
        continue;
      }
      await this.keepLease(run);
      const home = known.get(header.key);
      const isSame = home?.sourceUpdatedAt?.getTime() === header.modifiedAt?.getTime();
      if (home && isSame && !force) continue;
      try {
        const problem = await this.importHome(run, record, header, home);
        if (problem) this.logger.warn(`Bỏ qua nhà ${header.key}: ${problem}`);
      } catch (error) {
        if (!isDataError(error)) throw error;
        this.logger.warn(`Bỏ qua nhà ${header.key}: database không nhận dữ liệu`);
      }
    }
  }

  /** Trả lý do khi không nhập được. */
  private async importHome(
    run: Run,
    record: unknown,
    header: RecordHeader,
    home: KnownHome | undefined,
  ): Promise<string | null> {
    const { status, type, modifiedAt: sourceUpdatedAt } = header;
    if (type === null || header.isOptedOut) {
      // Không được phép hiện: ẩn cả trang, không chỉ khỏi tìm kiếm.
      if (home && !home.deletedAt) {
        await this.listings.update(home.id, { deletedAt: new Date(), sourceUpdatedAt });
        run.changed += 1;
      }
      return null;
    }
    if (!isOnMarket(header)) {
      // Hết bán: chỉ đổi trạng thái, và không nhập nhà chưa từng đăng ở đây.
      if (home && (home.status !== status || !home.sourceUpdatedAt)) {
        await this.listings.update(home.id, { status, sourceUpdatedAt });
        run.changed += 1;
      }
      return null;
    }

    const mapped = toHome(record, run.photoHosts);
    if (mapped.error !== undefined) return mapped.error;
    const { fields, photos, listedAt } = mapped;
    const isSameAddress =
      home?.addressLine === fields.addressLine &&
      home.city === fields.city &&
      home.state === fields.state &&
      home.postalCode === fields.postalCode;
    const knownPoint = home && isSameAddress ? home : null;
    const point = mapped.point ?? knownPoint ?? (await this.geocoding.locate(fields));
    if (!point) return 'không tìm được toạ độ';

    const { latitude, longitude } = point;
    const data = { ...fields, type, status, latitude, longitude, sourceUpdatedAt };
    if (!home) {
      const now = new Date();
      await this.sync.create(
        {
          ...data,
          source: run.source,
          externalId: header.key,
          brokerageId: run.brokerageId,
          listedAt: listedAt && listedAt < now ? listedAt : now,
        },
        photos,
      );
    } else {
      const isSamePhotos =
        photos.map(({ url }) => url).join() === home.photos.map(({ url }) => url).join();
      await this.listings.update(home.id, {
        ...data,
        deletedAt: null,
        brokerageId: run.brokerageId,
        ...(isSamePhotos ? {} : { photos: { deleteMany: {}, create: photos } }),
      });
    }
    run.changed += 1;
    return null;
  }

  private async keepLease(run: Run): Promise<void> {
    if (Date.now() - run.renewedAt >= RENEW_AFTER_MS) await this.advance(run, {});
  }

  private async advance(
    run: Run,
    data: { modifiedSince?: Date | null; reconciledAt?: Date },
  ): Promise<void> {
    const lockedUntil = new Date(Date.now() + LEASE_MS);
    if (!(await this.sync.advance(run.source, run.id, { ...data, lockedUntil }))) {
      throw new Error('Máy chủ khác đã giành lượt đồng bộ');
    }
    run.renewedAt = Date.now();
  }
}
