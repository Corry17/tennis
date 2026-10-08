import { Module } from '@nestjs/common'

import { AnalysisModule } from '../analysis/analysis.module'
import { GrowthController } from './growth.controller'
import { GrowthService } from './growth.service'

@Module({
  // 周报点评复用 AnalysisModule 里的 GeminiService
  imports: [AnalysisModule],
  controllers: [GrowthController],
  providers: [GrowthService],
  exports: [GrowthService]
})
export class GrowthModule {}
