import { Module } from '@nestjs/common'

import { PlazaModule } from '../plaza/plaza.module'
import { UserController } from './user.controller'
import { UserService } from './user.service'

@Module({
  // 「我的帖子」复用 PlazaService 的查询与格式化逻辑
  imports: [PlazaModule],
  controllers: [UserController],
  providers: [UserService]
})
export class UserModule {}
