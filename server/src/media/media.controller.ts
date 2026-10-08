import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  Query,
  UseGuards
} from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { CreateFolderDto, RenameFolderDto } from './dto/folder.dto'
import { CreateMediaDto, MoveMediaDto } from './dto/media.dto'
import { MediaService } from './media.service'

/** 成长记录媒体库，全部需要登录 */
@Controller('media')
@UseGuards(AuthGuard)
export class MediaController {
  constructor(private readonly media: MediaService) {}

  @Get('folders')
  listFolders(@CurrentUser() userId: string) {
    return this.media.listFolders(userId)
  }

  @Post('folders')
  createFolder(@CurrentUser() userId: string, @Body() dto: CreateFolderDto) {
    return this.media.createFolder(userId, dto)
  }

  @Put('folders/:id')
  renameFolder(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: RenameFolderDto
  ) {
    return this.media.renameFolder(userId, id, dto)
  }

  @Delete('folders/:id')
  deleteFolder(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.media.deleteFolder(userId, id)
  }

  @Get('items')
  listMedias(
    @CurrentUser() userId: string,
    @Query('folderId') folderId?: string
  ) {
    return this.media.listMedias(userId, folderId)
  }

  @Get('items/:id')
  getMedia(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.media.getMedia(userId, id)
  }

  @Post('items')
  createMedia(@CurrentUser() userId: string, @Body() dto: CreateMediaDto) {
    return this.media.createMedia(userId, dto)
  }

  @Put('items/:id/folder')
  moveMedia(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: MoveMediaDto
  ) {
    return this.media.moveMedia(userId, id, dto.folderId)
  }

  @Delete('items/:id')
  deleteMedia(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.media.deleteMedia(userId, id)
  }
}
