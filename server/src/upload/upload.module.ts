import { Module } from '@nestjs/common'

import { UploadController } from './upload.controller'
import { UploadService } from './upload.service'

@Module({
  controllers: [UploadController],
  providers: [UploadService],
  // AnalysisModule 需要用它存截帧图与标注图
  exports: [UploadService]
})
export class UploadModule {}
