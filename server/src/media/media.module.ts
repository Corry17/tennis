import { Module } from '@nestjs/common'

import { GrowthModule } from '../growth/growth.module'
import { MediaController } from './media.controller'
import { MediaService } from './media.service'

@Module({
  // 上传素材时自动打卡，需要 GrowthService
  imports: [GrowthModule],
  controllers: [MediaController],
  providers: [MediaService],
  exports: [MediaService]
})
export class MediaModule {}
