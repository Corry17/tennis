import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  IsNotEmpty
} from 'class-validator'

export class UpdateProfileDto {
  @IsString()
  @IsNotEmpty({ message: '昵称不能为空' })
  @MaxLength(20)
  nickname: string

  @IsOptional()
  @IsString()
  avatar?: string

  @IsOptional()
  @IsString()
  gender?: string

  @IsOptional()
  @IsString()
  birthYear?: string

  @IsOptional()
  @IsString()
  years?: string

  @IsOptional()
  @IsString()
  hand?: string

  @IsOptional()
  @IsString()
  backhand?: string

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  region?: string[]

  @IsOptional()
  @IsString()
  ntrp?: string

  @IsOptional()
  @IsString()
  @MaxLength(100)
  intro?: string
}
