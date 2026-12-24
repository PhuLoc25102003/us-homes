import { Module } from '@nestjs/common';
import { BrokeragesModule } from '../brokerages/brokerages.module';
import { HomeReportsController } from './home-reports.controller';
import { HomeReportsRepository } from './home-reports.repository';
import { HomeReportsService } from './home-reports.service';
import { ListingBatchesService } from './listing-batches.service';
import { ListingPhotosController } from './listing-photos.controller';
import { ListingPhotosRepository } from './listing-photos.repository';
import { ListingPhotosService } from './listing-photos.service';
import { ListingsController } from './listings.controller';
import { ListingsRepository } from './listings.repository';
import { ListingsService } from './listings.service';
import { OpenHousesController } from './open-houses.controller';
import { OpenHousesRepository } from './open-houses.repository';
import { OpenHousesService } from './open-houses.service';
import { ReportLinksController } from './report-links.controller';

@Module({
  imports: [BrokeragesModule],
  controllers: [
    ListingsController,
    ListingPhotosController,
    OpenHousesController,
    ReportLinksController,
    HomeReportsController,
  ],
  providers: [
    ListingsService,
    ListingBatchesService,
    ListingsRepository,
    ListingPhotosService,
    ListingPhotosRepository,
    OpenHousesService,
    OpenHousesRepository,
    HomeReportsService,
    HomeReportsRepository,
  ],
  exports: [ListingsRepository, HomeReportsService],
})
export class ListingsModule {}
