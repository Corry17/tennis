import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
  UseGuards
} from '@nestjs/common'

import { AuthGuard, OptionalAuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { CreateCommentDto, CreatePostDto } from './dto/create-post.dto'
import { PostListQueryDto } from './dto/post-list-query.dto'
import { PlazaService } from './plaza.service'

@Controller('plaza')
export class PlazaController {
  constructor(private readonly plaza: PlazaService) {}

  /** GET /api/plaza/posts —— 未登录也可浏览 */
  @Get('posts')
  @UseGuards(OptionalAuthGuard)
  findAll(@Query() query: PostListQueryDto, @CurrentUser() userId?: string) {
    return this.plaza.findAll(query, userId)
  }

  /** GET /api/plaza/posts/:id */
  @Get('posts/:id')
  @UseGuards(OptionalAuthGuard)
  findOne(@Param('id') id: string, @CurrentUser() userId?: string) {
    return this.plaza.findOne(id, userId)
  }

  /** POST /api/plaza/posts */
  @Post('posts')
  @UseGuards(AuthGuard)
  create(@CurrentUser() userId: string, @Body() dto: CreatePostDto) {
    return this.plaza.create(userId, dto)
  }

  /** DELETE /api/plaza/posts/:id */
  @Delete('posts/:id')
  @UseGuards(AuthGuard)
  remove(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.plaza.remove(userId, id)
  }

  /** POST /api/plaza/posts/:id/like */
  @Post('posts/:id/like')
  @UseGuards(AuthGuard)
  toggleLike(@CurrentUser() userId: string, @Param('id') id: string) {
    return this.plaza.toggleLike(userId, id)
  }

  /** POST /api/plaza/posts/:id/comments */
  @Post('posts/:id/comments')
  @UseGuards(AuthGuard)
  addComment(
    @CurrentUser() userId: string,
    @Param('id') id: string,
    @Body() dto: CreateCommentDto
  ) {
    return this.plaza.addComment(userId, id, dto.content)
  }
}
