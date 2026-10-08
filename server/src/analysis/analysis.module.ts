import { Module } from '@nestjs/common'

import { UploadModule } from '../upload/upload.module'
import { AnalysisController } from './analysis.controller'
import { AnalysisService } from './analysis.service'
import { FrameService } from './frame.service'
import { GeminiService } from './gemini.service'
import { GoodTennisService } from './good-tennis.service'

@Module({
  imports: [UploadModule],
  controllers: [AnalysisController],
  providers: [AnalysisService, GeminiService, FrameService, GoodTennisService],
  // GrowthModule 的周报需要复用 GeminiService
  exports: [GeminiService]
})
export class AnalysisModule {}
