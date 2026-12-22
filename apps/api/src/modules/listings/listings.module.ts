import { Module } from '@nestjs/common';
import { ListingPhotosController } from './listing-photos.controller';
import { ListingPhotosRepository } from './listing-photos.repository';
import { ListingPhotosService } from './listing-photos.service';
import { ListingsController } from './listings.controller';
import { ListingsRepository } from './listings.repository';
import { ListingsService } from './listings.service';

@Module({
  controllers: [ListingsController, ListingPhotosController],
  providers: [ListingsService, ListingsRepository, ListingPhotosService, ListingPhotosRepository],
  exports: [ListingsRepository],
})
export class ListingsModule {}
