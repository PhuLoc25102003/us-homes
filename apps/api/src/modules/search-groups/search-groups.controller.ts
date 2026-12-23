import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Post, Query } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  searchGroupHomesQuerySchema,
  searchGroupHomesResponseSchema,
  searchGroupInviteResponseSchema,
  searchGroupOfferResponseSchema,
  searchGroupResponseSchema,
  searchGroupTokenSchema,
  type SearchGroupHomesQuery,
  type SearchGroupTokenInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodQuery } from '../../common/decorators/api-zod-query.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { SearchGroupsService } from './search-groups.service';

/** Nhóm của chính người gọi: tìm theo `user.id`, không nhận mã nhóm từ client. */
@ApiTags('search-group')
@ApiCookieAuth()
@Controller('search-group')
export class SearchGroupsController {
  constructor(private readonly groups: SearchGroupsService) {}

  @Get()
  @ApiOperation({ summary: 'People the caller looks for a home with' })
  @ApiZodResponse(searchGroupResponseSchema)
  find(@CurrentUser() user: CurrentUserData) {
    return this.groups.find(user.id);
  }

  @Get('homes')
  @ApiOperation({ summary: 'Homes saved by anyone in the group, most saved first' })
  @ApiZodQuery(searchGroupHomesQuerySchema)
  @ApiZodResponse(searchGroupHomesResponseSchema)
  homes(
    @CurrentUser() user: CurrentUserData,
    @Query(new ZodValidationPipe(searchGroupHomesQuerySchema)) query: SearchGroupHomesQuery,
  ) {
    return this.groups.homes(user.id, query);
  }

  @Post('invite')
  @ApiOperation({ summary: 'Make a one-time invite. The one made before stops working' })
  @ApiZodResponse(searchGroupInviteResponseSchema, HttpStatus.CREATED)
  invite(@CurrentUser() user: CurrentUserData) {
    return this.groups.invite(user.id);
  }

  /** POST để mã không nằm trên URL và trong log. */
  @Post('offer')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Who is in the group that the invite opens' })
  @ApiZodBody(searchGroupTokenSchema)
  @ApiZodResponse(searchGroupOfferResponseSchema)
  offer(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(searchGroupTokenSchema)) { token }: SearchGroupTokenInput,
  ) {
    return this.groups.offer(user.id, token);
  }

  @Post('join')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Join with an invite' })
  @ApiZodBody(searchGroupTokenSchema)
  join(
    @CurrentUser() user: CurrentUserData,
    @Body(new ZodValidationPipe(searchGroupTokenSchema)) { token }: SearchGroupTokenInput,
  ): Promise<void> {
    return this.groups.join(user.id, token);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Leave the group. Any open invite stops working' })
  leave(@CurrentUser() user: CurrentUserData): Promise<void> {
    return this.groups.leave(user.id);
  }
}
