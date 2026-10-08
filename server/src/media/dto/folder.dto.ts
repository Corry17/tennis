import { IsNotEmpty, IsString, MaxLength } from 'class-validator'

export class CreateFolderDto {
  @IsString()
  @IsNotEmpty({ message: '文件夹名称不能为空' })
  @MaxLength(20, { message: '文件夹名称不超过 20 字' })
  name: string
}

export class RenameFolderDto extends CreateFolderDto {}
