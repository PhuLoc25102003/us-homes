import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  priceEmailResponseSchema,
  savedHomeListResponseSchema,
  savedHomeNoteSchema,
  searchEmailSchema,
  unsubscribeSchema,
  visitSchema,
  type SavedHomeNoteInput,
  type SearchEmailInput,
  type UnsubscribeInput,
  type Visit,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { AnyOrigin, Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PriceEmailsService } from './price-emails.service';
import { SavedHomesService } from './saved-homes.service';

/** Dữ liệu của chính người gọi: luôn lọc theo `user.id`, không nhận id người khác từ client. */
@ApiTags('saved-homes')
@ApiCookieAuth()
@Controller('saved-homes')
export class SavedHomesController {
  constructor(
    private readonly saved: SavedHomesService,
    private readonly priceEmails: PriceEmailsService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Homes the caller saved' })
  @ApiZodResponse(savedHomeListResponseSchema)
  list(@CurrentUser() user: CurrentUserData) {
    return this.saved.list(user.id);
  }

  @Get('price-emails')
  @ApiOperation({ summary: 'Whether the caller gets emails about price cuts on saved homes' })
  @ApiZodResponse(priceEmailResponseSchema)
  priceEmailState(@CurrentUser() user: CurrentUserData) {
    return this.priceEmails.state(user.id);
  }

  @Put('price-emails')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Turn the email about price cuts on saved homes on or off' })
  @ApiZodBody(searchEmailSchema)
  setPriceEmails(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(searchEmailSchema)) dto: SearchEmailInput,
  ): Promise<void> {
    return this.priceEmails.set(user.id, dto);
  }

  /** Công khai vì hộp thư tự gọi, không có phiên. Mã trên URL theo RFC 8058, chỉ dùng để huỷ nhận. */
  @Public()
  @AnyOrigin()
  @Post('unsubscribe')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Stop every email about price cuts with the link in the email' })
  @ApiZodQuery(unsubscribeSchema)
  unsubscribe(
    @Query(new ZodValidationPipe(unsubscribeSchema)) { token }: UnsubscribeInput,
  ): Promise<void> {
    return this.priceEmails.unsubscribe(token);
  }

  @Put(':listingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Save a home (idempotent)' })
  add(@CurrentUser() user: CurrentUserData, @Param('listingId') listingId: string): Promise<void> {
    return this.saved.add(user.id, listingId);
  }

  @Put(':listingId/note')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Set the private note on a saved home; an empty note removes it' })
  @ApiZodBody(savedHomeNoteSchema)
  setNote(
    @CurrentUser() user: CurrentUserData,
    @Param('listingId') listingId: string,
    @Body(new ZodValidationPipe(savedHomeNoteSchema)) { note }: SavedHomeNoteInput,
  ): Promise<void> {
    return this.saved.setNote(user.id, listingId, note);
  }

  @Put(':listingId/visit')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Replace the private rating and checklist from visiting a saved home' })
  @ApiZodBody(visitSchema)
  setVisit(
    @CurrentUser() user: CurrentUserData,
    @Param('listingId') listingId: string,
    @Body(new ZodValidationPipe(visitSchema)) visit: Visit,
  ): Promise<void> {
    return this.saved.setVisit(user.id, listingId, visit);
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
