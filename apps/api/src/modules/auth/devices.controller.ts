import { Controller, Delete, Get, HttpCode, HttpStatus, Param, Req } from '@nestjs/common';
import { ApiCookieAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { devicesResponseSchema } from '@homes/shared';
import type { FastifyRequest } from 'fastify';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { CurrentUserData } from '../../common/decorators/current-user.decorator';
import { DevicesService } from './devices.service';

@ApiTags('auth')
@ApiCookieAuth()
@Controller('auth/devices')
export class DevicesController {
  constructor(private readonly devices: DevicesService) {}

  @Get()
  @ApiOperation({ summary: 'Devices where the current account is logged in' })
  @ApiZodResponse(devicesResponseSchema)
  list(@CurrentUser() user: CurrentUserData, @Req() request: FastifyRequest) {
    return this.devices.list(user, request);
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Log out of every device except this one' })
  endOthers(@CurrentUser() user: CurrentUserData, @Req() request: FastifyRequest) {
    return this.devices.endOthers(user, request);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Log out of one other device' })
  end(
    @CurrentUser() user: CurrentUserData,
    @Param('id') id: string,
    @Req() request: FastifyRequest,
  ) {
    return this.devices.endOthers(user, request, id);
  }
}
