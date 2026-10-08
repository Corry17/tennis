import {
  IsArray,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength
} from 'class-validator'

export class CreatePostDto {
  @IsString()
  @IsNotEmpty()
  sport: string

  @IsString()
  @IsNotEmpty()
  city: string

  @IsString()
  @IsNotEmpty({ message: '帖子内容不能为空' })
  @MaxLength(500)
  content: string

  /** 图片 OSS 地址，客户端已直传完成 */
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  images?: string[]

  @IsString()
  @IsNotEmpty()
  tag: string
}

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty({ message: '评论内容不能为空' })
  @MaxLength(200)
  content: string
}
