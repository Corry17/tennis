import { Module } from '@nestjs/common'

import { OptionalAuthGuard } from '../common/auth.guard'
import { PlazaController } from './plaza.controller'
import { PlazaService } from './plaza.service'

@Module({
  controllers: [PlazaController],
  providers: [PlazaService, OptionalAuthGuard],
  // UserModule 的「我的帖子」需要复用
  exports: [PlazaService]
})
export class PlazaModule {}
