import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { ScheduleModule } from '@nestjs/schedule'

import { PrismaModule } from './prisma/prisma.module'
import { AuthModule } from './auth/auth.module'
import { UserModule } from './user/user.module'
import { PlazaModule } from './plaza/plaza.module'
import { RatingModule } from './rating/rating.module'
import { UploadModule } from './upload/upload.module'
import { HeadlineModule } from './headline/headline.module'
import { MediaModule } from './media/media.module'
import { AnalysisModule } from './analysis/analysis.module'
import { GrowthModule } from './growth/growth.module'

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    // 热点抓取定时任务依赖调度模块
    ScheduleModule.forRoot(),
    PrismaModule,
    AuthModule,
    UserModule,
    PlazaModule,
    RatingModule,
    UploadModule,
    HeadlineModule,
    MediaModule,
    AnalysisModule,
    GrowthModule
  ]
})
export class AppModule {}
