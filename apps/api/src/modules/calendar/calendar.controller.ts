import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  calendarDaysQuerySchema,
  calendarDaysResponseSchema,
  calendarNoteResponseSchema,
  calendarQuerySchema,
  calendarResponseSchema,
  createCalendarNoteSchema,
  type CalendarDaysQuery,
  type CalendarQuery,
  type CreateCalendarNoteInput,
} from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { CalendarService } from './calendar.service';

@ApiTags('calendar')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN')
@Controller('calendar')
export class CalendarController {
  constructor(private readonly calendar: CalendarService) {}

  @Get()
  @ApiOperation({ summary: 'Visits, calls, open houses, time off and own notes of one day' })
  @ApiZodQuery(calendarQuerySchema)
  @ApiZodResponse(calendarResponseSchema)
  day(
    @Query(new ZodValidationPipe(calendarQuerySchema)) query: CalendarQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.calendar.day(query, user, request.ip);
  }

  @Get('days')
  @ApiOperation({ summary: 'First things to do and their number on each day, for a month view' })
  @ApiZodQuery(calendarDaysQuerySchema)
  @ApiZodResponse(calendarDaysResponseSchema)
  days(
    @Query(new ZodValidationPipe(calendarDaysQuerySchema)) query: CalendarDaysQuery,
    @CurrentUser() user: CurrentUserData,
    @Req() request: FastifyRequest,
  ) {
    return this.calendar.days(query, user, request.ip);
  }

  @Post('notes')
  @ApiOperation({ summary: 'Add a note that only the caller can see' })
  @ApiZodBody(createCalendarNoteSchema)
  @ApiZodResponse(calendarNoteResponseSchema, 201)
  addNote(
    @Body(new ZodValidationPipe(createCalendarNoteSchema)) dto: CreateCalendarNoteInput,
    @CurrentUser() user: CurrentUserData,
  ) {
    return this.calendar.addNote(dto, user.id);
  }

  @Delete('notes/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete an own note' })
  removeNote(@Param('id') id: string, @CurrentUser() user: CurrentUserData): Promise<void> {
    return this.calendar.removeNote(id, user.id);
  }
}
