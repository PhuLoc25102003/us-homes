import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Ip,
  Param,
  Post,
} from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  createOpenHouseSchema,
  openHouseListResponseSchema,
  openHouseResponseSchema,
} from '@homes/shared';
import type { CreateOpenHouseInput } from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CheckOwnership } from '../../common/decorators/check-ownership.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { Roles } from '../../common/decorators/roles.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { OpenHousesService } from './open-houses.service';

/** Mọi route chỉ dành cho người sửa được căn nhà `:id`. */
@ApiTags('listings')
@ApiCookieAuth()
@Roles('AGENT', 'BROKER_ADMIN', 'ADMIN')
@CheckOwnership('listing')
@Controller('listings/:id/open-houses')
export class OpenHousesController {
  constructor(private readonly openHouses: OpenHousesService) {}

  @Get()
  @ApiOperation({ summary: 'Open houses that have not ended, soonest first' })
  @ApiZodResponse(openHouseListResponseSchema)
  list(@Param('id') id: string) {
    return this.openHouses.list(id);
  }

  @Post()
  @ApiOperation({ summary: 'Add an open house, in the local time of the home' })
  @ApiZodBody(createOpenHouseSchema)
  @ApiZodResponse(openHouseResponseSchema, 201)
  add(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(createOpenHouseSchema)) dto: CreateOpenHouseInput,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ) {
    return this.openHouses.add(id, dto, user, ip);
  }

  @Delete(':openHouseId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Cancel an open house' })
  remove(
    @Param('id') id: string,
    @Param('openHouseId') openHouseId: string,
    @CurrentUser() user: CurrentUserData,
    @Ip() ip: string,
  ): Promise<void> {
    return this.openHouses.remove(id, openHouseId, user, ip);
  }
}
