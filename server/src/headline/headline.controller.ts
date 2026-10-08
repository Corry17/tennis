import { Controller, Get, Query } from '@nestjs/common'

import { HeadlineService } from './headline.service'

@Controller('headlines')
export class HeadlineController {
  constructor(private readonly headline: HeadlineService) {}

  /** GET /api/headlines?sport= —— 未登录也可浏览 */
  @Get()
  findAll(@Query('sport') sport: string) {
    return this.headline.findAll(sport || 'tennis')
  }
}
