import { Type } from 'class-transformer'
import {
  IsIn,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Min
} from 'class-validator'

/** 动作类型，与需求文档 2.3 的六个技术分类一致 */
export const SHOT_TYPES = ['正手击球', '反手击球', '发球', '截击', '高压', '切削']

export class CreateActionAnalysisDto {
  @IsString()
  @IsNotEmpty()
  mediaId: string

  /** 指定动作类型可提高点评准确性 */
  @IsOptional()
  @IsIn(SHOT_TYPES)
  shotType?: string

  /** 视频截帧时间点（秒）。媒体为视频时必填，图片时忽略 */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  frameTime?: number
}

export class CreateMatchAnalysisDto {
  @IsString()
  @IsNotEmpty()
  mediaId: string
}

export class CreateFramesDto {
  @IsString()
  @IsNotEmpty()
  mediaId: string

  /** 候选帧数量，默认 9（九宫格） */
  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  count?: number
}
