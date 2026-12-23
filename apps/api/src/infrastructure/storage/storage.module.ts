import { Global, Module } from '@nestjs/common';
import { validateEnv } from '../../config/env';
import { createPhotoStore } from './photo-store';
import { StorageRepository } from './storage.repository';
import { PHOTO_STORE, StorageService } from './storage.service';

@Global()
@Module({
  providers: [
    StorageService,
    StorageRepository,
    { provide: PHOTO_STORE, useFactory: () => createPhotoStore(validateEnv(process.env)) },
  ],
  exports: [StorageService],
})
export class StorageModule {}
