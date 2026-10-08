import { Type } from 'class-transformer'
import {
  IsArray,
  IsIn,
  IsNotEmpty,
  IsObject,
  IsOptional,
  IsString,
  ValidateNested
} from 'class-validator'

export class RatingVideosDto {
  @IsString()
  @IsNotEmpty({ message: '请上传正手击球视频' })
  forehand: string

  @IsString()
  @IsNotEmpty({ message: '请上传反手击球视频' })
  backhand: string

  @IsString()
  @IsNotEmpty({ message: '请上传发球视频' })
  serve: string
}

export class MatchRecordDto {
  @IsString()
  @IsNotEmpty({ message: '比赛名称不能为空' })
  name: string

  @IsString()
  @IsNotEmpty({ message: '比赛日期不能为空' })
  date: string

  @IsOptional()
  @IsString()
  opponent?: string

  @IsOptional()
  @IsString()
  score?: string

  @IsIn(['胜', '负'], { message: '请选择比赛胜负' })
  result: string
}

export class CreateRatingDto {
  /** 三段动作视频的 OSS 地址 */
  @IsObject()
  @ValidateNested()
  @Type(() => RatingVideosDto)
  videos: RatingVideosDto

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => MatchRecordDto)
  matches?: MatchRecordDto[]

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  proofs?: string[]
}
