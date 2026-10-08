import {
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { PrismaService } from '../prisma/prisma.service'
import { CreatePostDto } from './dto/create-post.dto'
import { PostListQueryDto } from './dto/post-list-query.dto'

/** 查询帖子时统一带上作者资料、评论与点赞，便于组装客户端结构 */
const POST_INCLUDE = {
  user: { include: { profile: true } },
  comments: {
    orderBy: { createdAt: 'asc' as const },
    include: { user: { include: { profile: true } } }
  },
  likes: { select: { userId: true } }
}

@Injectable()
export class PlazaService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /plaza/posts —— 按运动+城市分页查询 */
  async findAll(query: PostListQueryDto, currentUserId?: string) {
    const page = query.page || 1
    const pageSize = query.pageSize || 20
    const where = {
      sport: query.sport,
      city: query.city,
      deletedAt: null
    }

    const [rows, total] = await Promise.all([
      this.prisma.post.findMany({
        where,
        include: POST_INCLUDE,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize
      }),
      this.prisma.post.count({ where })
    ])

    return {
      list: rows.map(row => this.toClient(row, currentUserId)),
      total
    }
  }

  /** GET /plaza/posts/:id */
  async findOne(id: string, currentUserId?: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null },
      include: POST_INCLUDE
    })
    if (!post) throw new NotFoundException('帖子不存在或已被删除')
    return this.toClient(post, currentUserId)
  }

  /** GET /user/posts —— 我发布的帖子 */
  async findMine(userId: string) {
    const rows = await this.prisma.post.findMany({
      where: { userId, deletedAt: null },
      include: POST_INCLUDE,
      orderBy: { createdAt: 'desc' }
    })
    return rows.map(row => this.toClient(row, userId))
  }

  /** POST /plaza/posts */
  async create(userId: string, dto: CreatePostDto) {
    const post = await this.prisma.post.create({
      data: {
        userId,
        sport: dto.sport,
        city: dto.city,
        content: dto.content,
        images: dto.images ?? [],
        tag: dto.tag
      },
      include: POST_INCLUDE
    })
    return this.toClient(post, userId)
  }

  /** DELETE /plaza/posts/:id —— 仅作者本人可删，软删除保留审计线索 */
  async remove(userId: string, id: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null }
    })
    if (!post) throw new NotFoundException('帖子不存在或已被删除')
    if (post.userId !== userId) throw new ForbiddenException('只能删除自己的帖子')

    await this.prisma.post.update({
      where: { id },
      data: { deletedAt: new Date() }
    })
    return null
  }

  /**
   * POST /plaza/posts/:id/like
   * 点赞记录与计数在同一事务内更新，避免并发下计数漂移。
   */
  async toggleLike(userId: string, id: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null }
    })
    if (!post) throw new NotFoundException('帖子不存在或已被删除')

    const existing = await this.prisma.postLike.findUnique({
      where: { postId_userId: { postId: id, userId } }
    })

    if (existing) {
      const [, updated] = await this.prisma.$transaction([
        this.prisma.postLike.delete({
          where: { postId_userId: { postId: id, userId } }
        }),
        this.prisma.post.update({
          where: { id },
          data: { likeCount: { decrement: 1 } }
        })
      ])
      return { liked: false, likes: updated.likeCount }
    }

    const [, updated] = await this.prisma.$transaction([
      this.prisma.postLike.create({ data: { postId: id, userId } }),
      this.prisma.post.update({
        where: { id },
        data: { likeCount: { increment: 1 } }
      })
    ])
    return { liked: true, likes: updated.likeCount }
  }

  /** POST /plaza/posts/:id/comments —— 返回评论后的完整帖子 */
  async addComment(userId: string, id: string, content: string) {
    const post = await this.prisma.post.findFirst({
      where: { id, deletedAt: null }
    })
    if (!post) throw new NotFoundException('帖子不存在或已被删除')

    await this.prisma.comment.create({
      data: { postId: id, userId, content }
    })
    return this.findOne(id, userId)
  }

  /** 数据库行转客户端 Post 结构 */
  private toClient(row: any, currentUserId?: string) {
    const profile = row.user?.profile
    return {
      id: row.id,
      sport: row.sport,
      city: row.city,
      author: profile?.nickname || '网球用户',
      level: profile?.ntrp ? `NTRP ${profile.ntrp}` : '未评分',
      time: this.formatTime(row.createdAt),
      content: row.content,
      images: row.images,
      tag: row.tag,
      likes: row.likeCount,
      liked: currentUserId
        ? row.likes?.some((like: any) => like.userId === currentUserId)
        : false,
      comments: (row.comments || []).map((item: any) => ({
        id: item.id,
        author: item.user?.profile?.nickname || '网球用户',
        content: item.content,
        time: this.formatTime(item.createdAt)
      })),
      mine: currentUserId ? row.userId === currentUserId : false
    }
  }

  /** 相对时间展示，与原型一致（刚刚 / N 分钟前 / N 小时前 / 日期） */
  private formatTime(date: Date): string {
    const diff = Date.now() - new Date(date).getTime()
    const minute = 60 * 1000
    const hour = 60 * minute
    const day = 24 * hour

    if (diff < minute) return '刚刚'
    if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`
    if (diff < day) return `${Math.floor(diff / hour)} 小时前`
    if (diff < 30 * day) return `${Math.floor(diff / day)} 天前`
    return new Date(date).toLocaleDateString()
  }
}
