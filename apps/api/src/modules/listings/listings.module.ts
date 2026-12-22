import { Module } from '@nestjs/common';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { ListingPhotosController } from './listing-photos.controller';
import { ListingPhotosRepository } from './listing-photos.repository';
import { ListingPhotosService } from './listing-photos.service';
import { ListingsController } from './listings.controller';
import { ListingsRepository } from './listings.repository';
import { ListingsService } from './listings.service';
import { OpenHousesController } from './open-houses.controller';
import { OpenHousesRepository } from './open-houses.repository';
import { OpenHousesService } from './open-houses.service';

@Module({
  imports: [BrokeragesModule],
  controllers: [ListingsController, ListingPhotosController, OpenHousesController],
  providers: [
    ListingsService,
    ListingsRepository,
    ListingPhotosService,
    ListingPhotosRepository,
    OpenHousesService,
    OpenHousesRepository,
  ],
  exports: [ListingsRepository],
})
export class ListingsModule {}
