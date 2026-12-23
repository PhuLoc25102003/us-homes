import { Body, Controller, HttpCode, HttpStatus, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import {
  homeOfferResponseSchema,
  homeOpinionInputSchema,
  homeSetTokenSchema,
  type HomeOpinionInput,
  type HomeSetTokenInput,
} from '@homes/shared';
import { ApiZodBody } from '../../common/decorators/api-zod-body.decorator';
import { ApiZodResponse } from '../../common/decorators/api-zod-response.decorator';
import { Public } from '../../common/decorators/public.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { HomeSetsService } from './home-sets.service';

/** Mã 256 bit trong link là quyền xem và trả lời. POST để mã không nằm trên URL và trong log. */
@ApiTags('leads')
@Public()
@Controller('homes-for-you')
export class HomeOffersController {
  constructor(private readonly sets: HomeSetsService) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Homes an agent picked, for the client with the link' })
  @ApiZodBody(homeSetTokenSchema)
  @ApiZodResponse(homeOfferResponseSchema)
  open(@Body(new ZodValidationPipe(homeSetTokenSchema)) { token }: HomeSetTokenInput) {
    return this.sets.open(token);
  }

  @Post('opinion')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Say whether a picked home is liked, or take the answer back' })
  @ApiZodBody(homeOpinionInputSchema)
  opinion(@Body(new ZodValidationPipe(homeOpinionInputSchema)) dto: HomeOpinionInput) {
    return this.sets.setOpinion(dto);
  }
}
