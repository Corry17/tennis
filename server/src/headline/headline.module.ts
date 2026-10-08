import { Module } from '@nestjs/common'

import { HeadlineController } from './headline.controller'
import { HeadlineService } from './headline.service'

@Module({
  controllers: [HeadlineController],
  providers: [HeadlineService]
})
export class HeadlineModule {}
