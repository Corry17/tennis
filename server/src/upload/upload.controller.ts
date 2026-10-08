import { Controller, Get, Query, UseGuards } from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { UploadService } from './upload.service'

@Controller('upload')
@UseGuards(AuthGuard)
export class UploadController {
  constructor(private readonly upload: UploadService) {}

  /** GET /api/upload/oss-policy?dir=&fileName= */
  @Get('oss-policy')
  createPolicy(
    @Query('dir') dir: string,
    @Query('fileName') fileName: string
  ) {
    return this.upload.createPolicy(dir || 'post', fileName || 'file.jpg')
  }
}
