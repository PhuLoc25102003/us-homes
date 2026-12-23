import { HttpStatus, Injectable } from '@nestjs/common';
import { ERROR_CODES, MAX_LISTING_PHOTOS, type UpdateListingPhotosInput } from '@homes/shared';
import { ok } from '../../common/base/pagination';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AppError } from '../../common/errors/app-error';
import { AuditService } from '../../infrastructure/audit/audit.service';
import { StorageService } from '../../infrastructure/storage/storage.service';
import { WebCacheService } from '../../infrastructure/web-cache/web-cache.service';
import { ListingPhotosRepository } from './listing-photos.repository';
import { ListingsRepository } from './listings.repository';

/** Đủ nét cho màn hình lớn khi xem toàn màn hình. */
const MAX_EDGE = 2560;

/** Quyền sửa nhà do `OwnershipGuard` kiểm tra trước. */
@Injectable()
export class ListingPhotosService {
  constructor(
    private readonly photos: ListingPhotosRepository,
    private readonly listings: ListingsRepository,
    private readonly storage: StorageService,
    private readonly audit: AuditService,
    private readonly webCache: WebCacheService,
  ) {}

  canUpload() {
    return ok({ canUpload: this.storage.isAvailable });
  }

  async list(listingId: string) {
    return ok({
      canUpload: this.storage.isAvailable,
      photos: await this.photos.list(listingId),
    });
  }

  async add(listingId: string, file: Buffer, user: CurrentUserData, ip: string) {
    const { key: storageKey, ...saved } = await this.storage.savePhoto(file, MAX_EDGE);
    const photo = await this.photos.add(listingId, { ...saved, storageKey }, MAX_LISTING_PHOTOS);
    if (!photo) {
      throw new AppError(
        ERROR_CODES.PHOTO_LIMIT,
        `A home can have up to ${MAX_LISTING_PHOTOS} photos`,
        HttpStatus.UNPROCESSABLE_ENTITY,
      );
    }
    await this.record('listing.photo.add', listingId, user, ip, { photoId: photo.id });
    await this.webCache.refresh(['listings']);
    return ok(photo);
  }

  async update(
    listingId: string,
    { photos }: UpdateListingPhotosInput,
    user: CurrentUserData,
    ip: string,
  ): Promise<void> {
    if (!(await this.photos.update(listingId, photos))) {
      throw new AppError(
        ERROR_CODES.CONFLICT,
        'The photos of this home changed. Load them again.',
        HttpStatus.CONFLICT,
      );
    }
    await this.record('listing.photo.update', listingId, user, ip);
    await this.webCache.refresh(['listings']);
  }

  async remove(
    listingId: string,
    photoId: string,
    user: CurrentUserData,
    ip: string,
  ): Promise<void> {
    if (!(await this.photos.remove(listingId, photoId))) {
      throw new AppError(ERROR_CODES.NOT_FOUND, 'Photo not found', HttpStatus.NOT_FOUND);
    }
    await this.record('listing.photo.delete', listingId, user, ip, { photoId });
    await this.webCache.refresh(['listings']);
  }

  private async record(
    action: 'listing.photo.add' | 'listing.photo.update' | 'listing.photo.delete',
    listingId: string,
    user: CurrentUserData,
    ip: string,
    meta?: { photoId: string },
  ) {
    await this.audit.record({
      actorId: user.id,
      brokerageId: await this.listings.findBrokerageId(listingId),
      action,
      entity: 'listing',
      entityId: listingId,
      ip,
      meta,
    });
  }
}
