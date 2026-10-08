import { Type } from 'class-transformer'
import {
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  Min
} from 'class-validator'

export class CreateMediaDto {
  /** 未指定时落入默认文件夹「网球高手」 */
  @IsOptional()
  @IsString()
  folderId?: string

  @IsIn(['video', 'image'], { message: '媒体类型只能是 video 或 image' })
  type: string

  /** 已直传 OSS 的地址 */
  @IsString()
  @IsNotEmpty({ message: '媒体地址不能为空' })
  url: string

  @IsOptional()
  @IsString()
  cover?: string

  @IsOptional()
  @IsString()
  @MaxLength(50)
  title?: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  duration?: number

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  size?: number

  /** 教学收藏不计入打球日历；旧客户端不传则保持自动打卡。 */
  @IsOptional()
  @IsBoolean()
  recordActivity?: boolean
}

export class MoveMediaDto {
  @IsString()
  @IsNotEmpty()
  folderId: string
}
