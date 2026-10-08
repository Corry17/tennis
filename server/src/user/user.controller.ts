import {
  Body,
  Controller,
  Delete,
  Get,
  Put,
  UseGuards
} from '@nestjs/common'

import { AuthGuard } from '../common/auth.guard'
import { CurrentUser } from '../common/current-user.decorator'
import { PlazaService } from '../plaza/plaza.service'
import { UpdateProfileDto } from './dto/update-profile.dto'
import { UserService } from './user.service'

/** 个人相关接口，全部需要登录 */
@Controller('user')
@UseGuards(AuthGuard)
export class UserController {
  constructor(
    private readonly user: UserService,
    private readonly plaza: PlazaService
  ) {}

  @Get('profile')
  getProfile(@CurrentUser() userId: string) {
    return this.user.getProfile(userId)
  }

  @Put('profile')
  updateProfile(
    @CurrentUser() userId: string,
    @Body() dto: UpdateProfileDto
  ) {
    return this.user.updateProfile(userId, dto)
  }

  @Get('stats')
  getStats(@CurrentUser() userId: string) {
    return this.user.getStats(userId)
  }

  /** GET /api/user/posts —— 我发布的帖子 */
  @Get('posts')
  getMyPosts(@CurrentUser() userId: string) {
    return this.plaza.findMine(userId)
  }

  @Delete('account')
  deleteAccount(@CurrentUser() userId: string) {
    return this.user.deleteAccount(userId)
  }
}
