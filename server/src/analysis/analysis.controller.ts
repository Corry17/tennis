import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { AnalysisService } from './analysis.service'
import {
  CreateActionAnalysisDto,
  CreateFramesDto,
  CreateMatchAnalysisDto,
  SHOT_TYPES
} from './dto/create-analysis.dto'

@Controller('analysis')
@UseGuards(AuthGuard)
export class AnalysisController {
  constructor(private readonly analysis: AnalysisService) {}

  /** GET /api/analysis/shot-types —— 可选的动作类型 */
  @Get('shot-types')
  shotTypes() {
    return SHOT_TYPES
  }

  @Get('tasks')
  list(@CurrentUser() userId: string) {
    return this.analysis.list(userId)
  }

  /** 客户端轮询此接口获取任务进度 */
  @Get('tasks/:id')
  findOne(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.analysis.findOne(userId, id)
  }

  /** POST /api/analysis/frames —— 为视频抽候选帧供选择 */
  @Post('frames')
  createFrames(
    @CurrentUser() userId: string,
    @Body() dto: CreateFramesDto
  ) {
    return this.analysis.createFrames(userId, dto.mediaId, dto.count)
  }

  /** POST /api/analysis/action —— Gemini 动作分析（照片或视频截帧） */
  @Post('action')
  createAction(
    @CurrentUser() userId: string,
    @Body() dto: CreateActionAnalysisDto
  ) {
    return this.analysis.createActionAnalysis(userId, dto)
  }

  /** POST /api/analysis/match —— Good-Tennis 比赛分析 */
  @Post('match')
  createMatch(
    @CurrentUser() userId: string,
    @Body() dto: CreateMatchAnalysisDto
  ) {
    return this.analysis.createMatchAnalysis(userId, dto.mediaId)
  }
}
