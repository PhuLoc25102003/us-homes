import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
  Put,
  Query,
  Req,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOkResponse, ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import {
  areaNameResponseSchema,
  usStateSchema,
  bulkListingsSchema,
  createListingSchema,
  importListingsSchema,
  importResultResponseSchema,
  listingAreasResponseSchema,
  listingBoundaryQuerySchema,
  listingBoundaryResponseSchema,
  listingCitiesResponseSchema,
  listingCountResponseSchema,
  listingCreatedResponseSchema,
  listingDetailResponseSchema,
  listingExportQuerySchema,
  listingListResponseSchema,
  listingPageSchema,
  listingMapQuerySchema,
  listingRelaxQuerySchema,
  listingRelaxResponseSchema,
  listingSearchSchema,
  listingSitemapQuerySchema,
  listingSitemapResponseSchema,
  assignAgentSchema,
  managedListingDetailResponseSchema,
  managedListingPageSchema,
  managedListingQuerySchema,
  nearbyHomesResponseSchema,
  nearbyHomesSchema,
  sitemapAreasResponseSchema,
  updateListingSchema,
  photoUploadResponseSchema,
} from '@homes/shared';
import type {
  AssignAgentInput,
  BulkListingsInput,
  CreateListingInput,
  ImportListingsInput,
  ListingBoundaryQuery,
  ListingExportQuery,
  ListingMapQuery,
  ListingRelaxQuery,
  ListingSearch,
  ListingSitemapQuery,
  ManagedListingQuery,
  NearbyHomesInput,
  UpdateListingInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { EXCEL_TYPE } from '../../common/base/table-file';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser, OptionalUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { OptionalAuth, Public } from '../../common/decorators/public.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { PublicCache } from '../../common/interceptors/public-cache.interceptor';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListingBatchesService } from './listing-batches.service';
import { ListingPhotosService } from './listing-photos.service';
import { HomeReportsService } from './home-reports.service';
import { ListingsService } from './listings.service';

@ApiTags('listings')
@Controller('listings')
export class ListingsController {
  constructor(
    private readonly listings: ListingsService,
    private readonly photos: ListingPhotosService,
    private readonly batches: ListingBatchesService,
    private readonly reports: HomeReportsService,
  ) {}

  @Public()
  @PublicCache()
  @Get()
  @ApiOperation({ summary: 'Search listings (cursor pagination)' })
  @ApiZodQuery(listingSearchSchema)
  @ApiZodResponse(listingPageSchema)
  search(@Query(new ZodValidationPipe(listingSearchSchema)) query: ListingSearch) {
    return this.listings.search(query);
  }

  @Public()
  @PublicCache()
  @Get('map')
  @ApiOperation({ summary: 'Listings inside a map bounding box (west,south,east,north)' })
  @ApiZodQuery(listingMapQuerySchema)
  @ApiZodResponse(listingListResponseSchema)
  map(@Query(new ZodValidationPipe(listingMapQuerySchema)) query: ListingMapQuery) {
    return this.listings.inBbox(query);
  }

  /** POST để vị trí của khách không nằm trên URL, trong log hay trong cache của CDN. */
  @Public()
  @Post('nearby')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'Active homes closest to a rough point, a city or a ZIP code' })
  @ApiZodBody(nearbyHomesSchema)
  @ApiZodResponse(nearbyHomesResponseSchema)
  nearby(@Body(new ZodValidationPipe(nearbyHomesSchema)) { near }: NearbyHomesInput) {
    return this.listings.nearby(near);
  }

  @Public()
  @PublicCache()
  @Get('count')
  @ApiOperation({ summary: 'How many homes match the filters' })
  @ApiZodQuery(listingRelaxQuerySchema)
  @ApiZodResponse(listingCountResponseSchema)
  count(@Query(new ZodValidationPipe(listingRelaxQuerySchema)) query: ListingRelaxQuery) {
    return this.listings.count(query);
  }

  @Public()
  @PublicCache()
  @Get('boundary')
  @ApiOperation({ summary: 'Outline of a state, city or ZIP code, null when there is none' })
  @ApiZodQuery(listingBoundaryQuerySchema)
  @ApiZodResponse(listingBoundaryResponseSchema)
  boundary(@Query(new ZodValidationPipe(listingBoundaryQuerySchema)) query: ListingBoundaryQuery) {
    return this.listings.boundary(query);
  }

  @Public()
  @PublicCache()
  @Get('relax')
  @ApiOperation({ summary: 'Which single filter to drop to find homes, most homes first' })
  @ApiZodQuery(listingRelaxQuerySchema)
  @ApiZodResponse(listingRelaxResponseSchema)
  relax(@Query(new ZodValidationPipe(listingRelaxQuerySchema)) query: ListingRelaxQuery) {
    return this.listings.relax(query);
  }

  @Public()
  @PublicCache()
  @Get('areas')
  @ApiOperation({ summary: 'Cities with active listings, most homes first' })
  @ApiZodResponse(listingAreasResponseSchema)
  areas() {
    return this.listings.areas();
  }

  @Public()
  @PublicCache()
  @Get('cities')
  @ApiOperation({ summary: 'Every city with active listings, most homes first' })
  @ApiZodResponse(listingCitiesResponseSchema)
  cities() {
    return this.listings.cities();
  }

  @Public()
  @PublicCache()
  @Get('areas/:state/:city')
  @ApiOperation({ summary: 'Real city name and ZIPs for the slug used in area page URLs' })
  @ApiZodResponse(areaNameResponseSchema)
  areaName(
    @Param('state', new ZodValidationPipe(usStateSchema)) state: string,
    @Param('city') city: string,
  ) {
    return this.listings.areaName(state, city);
  }

  @Public()
  @PublicCache()
  @Get('sitemap')
  @ApiOperation({ summary: 'Listing pages for the sitemap, in fixed batches' })
  @ApiZodQuery(listingSitemapQuerySchema)
  @ApiZodResponse(listingSitemapResponseSchema)
  sitemap(@Query(new ZodValidationPipe(listingSitemapQuerySchema)) { page }: ListingSitemapQuery) {
    return this.listings.sitemap(page);
  }

  @Public()
  @PublicCache()
  @Get('sitemap/areas')
  @ApiOperation({ summary: 'City and ZIP pages with enough homes to be indexed' })
  @ApiZodResponse(sitemapAreasResponseSchema)
  sitemapAreas() {
    return this.listings.sitemapAreas();
  }

  /** Trang nhà render tĩnh nên trình duyệt tự báo. Chỉ cộng một con số, không lưu ai xem. */
  @OptionalAuth()
  @Post(':id/view')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Count one view of a home page. Views by staff are not counted' })
  countView(
    @Param('id') id: string,
    @OptionalUser() viewer: CurrentUserData | null,
  ): Promise<void> {
    return this.reports.countView(id, viewer);
  }

  @Get('managed')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Listings of the caller brokerage in every status, newest first' })
  @ApiZodQuery(managedListingQuerySchema)
  @ApiZodResponse(managedListingPageSchema)
  managed(
    @Query(new ZodValidationPipe(managedListingQuerySchema)) query: ManagedListingQuery,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.listings.managed(query, user);
  }

  /** Bản đầy đủ cho form sửa: không qua cache, chỉ người sửa được nhà mới đọc. */
  @Get('managed/:id')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('listing')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Listing the caller may edit' })
  @ApiZodResponse(managedListingDetailResponseSchema)
  managedDetail(@Param('id') id: string) {
    return this.listings.managedDetail(id);
  }

  @Get('export')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @Header('Cache-Control', 'no-store')
  @ApiOperation({ summary: 'CSV or Excel file with the homes that match the managed list filters' })
  @ApiZodQuery(listingExportQuerySchema)
  @ApiProduces('text/csv', EXCEL_TYPE)
  @ApiOkResponse({ schema: { type: 'string' } })
  exportFile(
    @Query(new ZodValidationPipe(listingExportQuerySchema)) query: ListingExportQuery,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.listings.exportFile(query, user);
  }

  @Public()
  @PublicCache()
  @Get(':id')
  @ApiOperation({ summary: 'Listing detail' })
  @ApiZodResponse(listingDetailResponseSchema)
  detail(@Param('id') id: string) {
    return this.listings.detail(id);
  }

  @Public()
  @PublicCache()
  @Get(':id/similar')
  @ApiOperation({ summary: 'Active listings in the same city, closest in type and price' })
  @ApiZodResponse(listingListResponseSchema)
  similar(@Param('id') id: string) {
    return this.listings.similar(id);
  }

  @Get('photo-upload')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Whether this server accepts photos, asked before a listing exists' })
  @ApiZodResponse(photoUploadResponseSchema)
  photoUpload() {
    return this.photos.canUpload();
  }

  @Post()
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Create a listing for the caller, or for an agent the caller manages' })
  @ApiZodBody(createListingSchema)
  @ApiZodResponse(listingCreatedResponseSchema, 201)
  create(
    @Body(new ZodValidationPipe(createListingSchema)) dto: CreateListingInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.listings.create(dto, user, ip);
  }

  /** Quyền trên từng nhà kiểm tra trong service, vì guard chỉ đọc được một `id` trên URL. */
  @Post('bulk')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Change status, agent, or remove up to 50 homes; all must be editable' })
  @ApiZodBody(bulkListingsSchema)
  bulk(
    @Body(new ZodValidationPipe(bulkListingsSchema)) dto: BulkListingsInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.batches.change(dto, user, ip);
  }

  @Post('import')
  @HttpCode(HttpStatus.OK)
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Check a CSV file of homes, or add the next group of homes from it' })
  @ApiZodBody(importListingsSchema)
  @ApiZodResponse(importResultResponseSchema)
  importCsv(
    @Body(new ZodValidationPipe(importListingsSchema)) dto: ImportListingsInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.batches.import(dto, user, ip);
  }

  @Patch(':id')
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('listing')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Update a listing the caller may edit' })
  @ApiZodBody(updateListingSchema)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateListingSchema)) dto: UpdateListingInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.listings.update(id, dto, user, ip);
  }

  @Put(':id/agent')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('listing')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Put another agent in charge of a listing' })
  @ApiZodBody(assignAgentSchema)
  assign(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignAgentSchema)) { agentId }: AssignAgentInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.listings.assign(id, agentId, user, ip);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('listing')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Soft-delete a listing the caller may edit' })
  remove(
    @Param('id') id: string,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ): Promise<void> {
    return this.listings.remove(id, user, request.ip);
  }

  @Post(':id/restore')
  @HttpCode(HttpStatus.NO_CONTENT)
  @Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
  @CheckOwnership('removedListing')
  @ApiCookieAuth()
  @ApiOperation({ summary: 'Bring back a removed listing, off the market' })
  restore(@Param('id') id: string, @CurrentUser() user: CurrentUserData, @Ip() ip: string) {
    return this.listings.restore(id, user, ip);
  }
}
