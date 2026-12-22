import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { listingListResponseSchema } from '@homes/shared';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { SavedHomesService } from './saved-homes.service';

/** Dữ liệu của chính người gọi: luôn lọc theo `user.id`, không nhận id người khác từ client. */
@ApiTags('saved-homes')
@ApiBearerAuth()
@Controller('saved-homes')
export class SavedHomesController {
  constructor(private readonly saved: SavedHomesService) {}

  @Get()
  @ApiOperation({ summary: 'Homes the caller saved' })
  @ApiZodResponse(listingListResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.saved.list(user.id);
  }

  @Put(':listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Save a home (idempotent)' })
  add(@CurrentUser() user: CurrentUserData, @Param('listingId') listingId: string): Promise<void> {
    return this.saved.add(user.id, listingId);
  }

  @Delete(':listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a saved home' })
  remove(
    @CurrentUser() user: CurrentUserData,
    @Param('listingId') listingId: string,
  ): Promise<void> {
    return this.saved.remove(user.id, listingId);
  }
}
