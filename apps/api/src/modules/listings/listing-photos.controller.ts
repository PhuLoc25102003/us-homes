import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  managedPhotoResponseSchema,
  managedPhotosResponseSchema,
  updateListingPhotosSchema,
} from '@homes/shared';
import type { UpdateListingPhotosInput } from '@homes/shared';
import { ApiPhotoBody } from '../../common/decorators/api-photo-body.decorator';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { PhotoFile } from '../../common/decorators/photo-file.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ListingPhotosService } from './listing-photos.service';

/** Mọi route chỉ dành cho người sửa được căn nhà `:id`. */
@ApiTags('listings')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
@CheckOwnership('listing')
@Controller('listings/:id/photos')
export class ListingPhotosController {
  constructor(private readonly photos: ListingPhotosService) {}

  @Get()
  @ApiOperation({ summary: 'Photos of a listing the caller may edit, in order' })
  @ApiZodResponse(managedPhotosResponseSchema)
  list(@Param('id') id: string) {
    return this.photos.list(id);
  }

  @Post()
  @ApiOperation({ summary: 'Add a JPEG, PNG or WebP photo, up to 15 MB' })
  @ApiPhotoBody()
  @ApiZodResponse(managedPhotoResponseSchema, 201)
  add(
    @Param('id') id: string,
    @PhotoFile() file: Buffer,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.photos.add(id, file, user, ip);
  }

  @Patch()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set the order, alt text and light of the photos' })
  @ApiZodBody(updateListingPhotosSchema)
  update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateListingPhotosSchema)) dto: UpdateListingPhotosInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ): Promise<void> {
    return this.photos.update(id, dto, user, ip);
  }

  @Delete(':photoId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a photo' })
  remove(
    @Param('id') id: string,
    @Param('photoId') photoId: string,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ): Promise<void> {
    return this.photos.remove(id, photoId, user, ip);
  }
}
