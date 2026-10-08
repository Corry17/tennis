import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { CreateRatingDto } from './dto/create-rating.dto'
import { RatingService } from './rating.service'

@Controller('rating')
@UseGuards(AuthGuard)
export class RatingController {
  constructor(private readonly rating: RatingService) {}

  /** GET /api/rating/application */
  @Get('application')
  findLatest(@CurrentUser() userId: string) {
    return this.rating.findLatest(userId)
  }

  /** POST /api/rating/applications */
  @Post('applications')
  create(@CurrentUser() userId: string, @Body() dto: CreateRatingDto) {
    return this.rating.create(userId, dto)
  }
}
