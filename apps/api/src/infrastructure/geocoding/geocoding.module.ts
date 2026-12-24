import { Global, Module } from '@nestjs/common';
import { BoundaryService } from './boundary.service';
import { GeocodingService } from './geocoding.service';

@Global()
@Module({
  providers: [GeocodingService, BoundaryService],
  exports: [GeocodingService, BoundaryService],
})
export class GeocodingModule {}
