import { Injectable, NotFoundException } from '@nestjs/common'

import { PrismaService } from '../prisma/prisma.service'
import { UpdateProfileDto } from './dto/update-profile.dto'

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /user/profile */
  async getProfile(userId: string) {
    const profile = await this.prisma.profile.findUnique({ where: { userId } })
    if (!profile) return null
    return this.toClient(profile)
  }

  /** PUT /user/profile —— 首次保存创建，之后更新 */
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const data = {
      nickname: dto.nickname,
      avatar: dto.avatar ?? '',
      gender: dto.gender ?? '',
      birthYear: dto.birthYear ?? '',
      years: dto.years ?? '',
      hand: dto.hand ?? '',
      backhand: dto.backhand ?? '',
      region: dto.region ?? [],
      ntrp: dto.ntrp ?? '',
      intro: dto.intro ?? ''
    }
    const profile = await this.prisma.profile.upsert({
      where: { userId },
      create: { userId, ...data },
      update: data
    })
    return this.toClient(profile)
  }

  /** GET /user/stats —— 发帖数、获赞数、收到的评论数 */
  async getStats(userId: string) {
    const [posts, likes, comments] = await Promise.all([
      this.prisma.post.count({ where: { userId, deletedAt: null } }),
      this.prisma.postLike.count({ where: { post: { userId } } }),
      this.prisma.comment.count({ where: { post: { userId } } })
    ])
    return { posts, likes, comments }
  }

  /**
   * DELETE /user/account —— 账号注销与数据删除。
   * 用户主表软删除保留 openid（防止注销后立刻重注册绕过风控），
   * 资料与内容硬删除，满足「删除个人数据」的合规要求。
   */
  async deleteAccount(userId: string) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } })
    if (!user) throw new NotFoundException('用户不存在')

    await this.prisma.$transaction([
      this.prisma.profile.deleteMany({ where: { userId } }),
      this.prisma.post.deleteMany({ where: { userId } }),
      this.prisma.comment.deleteMany({ where: { userId } }),
      this.prisma.postLike.deleteMany({ where: { userId } }),
      this.prisma.ratingApplication.deleteMany({ where: { userId } }),
      this.prisma.user.update({
        where: { id: userId },
        data: { deletedAt: new Date() }
      })
    ])
    return null
  }

  /** 数据库字段转客户端 UserProfile 结构 */
  private toClient(profile: any) {
    return {
      nickname: profile.nickname,
      avatar: profile.avatar,
      gender: profile.gender,
      birthYear: profile.birthYear,
      years: profile.years,
      hand: profile.hand,
      backhand: profile.backhand,
      region: profile.region,
      ntrp: profile.ntrp,
      intro: profile.intro
    }
  }
}
