import { Type } from 'class-transformer'
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min
} from 'class-validator'

export const CHECK_IN_KINDS = ['训练', '单打', '双打', '比赛', '体能']

export class CheckInDto {
  /** YYYY-MM-DD */
  @IsString()
  @IsNotEmpty({ message: '请选择日期' })
  date: string

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  @Max(600)
  minutes?: number

  @IsOptional()
  @IsIn(CHECK_IN_KINDS)
  kind?: string

  /** 自评状态 1~5 */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(5)
  feeling?: number

  @IsOptional()
  @IsString()
  @MaxLength(100)
  note?: string
}
