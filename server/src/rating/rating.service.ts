import { BadRequestException, Injectable } from '@nestjs/common'

import { PrismaService } from '../prisma/prisma.service'
import { CreateRatingDto } from './dto/create-rating.dto'

/** 两次申请的最小间隔：30 天（需求文档 2.1.2 防刷分规则） */
const APPLY_INTERVAL = 30 * 24 * 60 * 60 * 1000

@Injectable()
export class RatingService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /rating/application —— 最近一次申请（含评审结果） */
  async findLatest(userId: string) {
    const application = await this.prisma.ratingApplication.findFirst({
      where: { userId },
      orderBy: { submittedAt: 'desc' },
      include: { matches: true, result: true }
    })
    return application ? this.toClient(application) : null
  }

  /** POST /rating/applications */
  async create(userId: string, dto: CreateRatingDto) {
    const last = await this.prisma.ratingApplication.findFirst({
      where: { userId },
      orderBy: { submittedAt: 'desc' }
    })

    // 已完成或已驳回的申请可以重新提交；在审核中的需等待结果
    if (last && ['待审核', '审核中'].includes(last.status)) {
      throw new BadRequestException('已有申请在评审中，请等待结果')
    }
    if (
      last &&
      Date.now() - new Date(last.submittedAt).getTime() < APPLY_INTERVAL
    ) {
      throw new BadRequestException('每 30 天只能提交一次评分申请')
    }

    const application = await this.prisma.ratingApplication.create({
      data: {
        userId,
        forehandVideo: dto.videos.forehand,
        backhandVideo: dto.videos.backhand,
        serveVideo: dto.videos.serve,
        proofs: dto.proofs ?? [],
        matches: {
          create: (dto.matches ?? []).map(item => ({
            name: item.name,
            date: item.date,
            opponent: item.opponent ?? '',
            score: item.score ?? '',
            result: item.result
          }))
        }
      },
      include: { matches: true, result: true }
    })

    // TODO: 入队触发 AI 辅助分析（姿态估计生成动作报告，供评审参考）
    return this.toClient(application)
  }

  private toClient(row: any) {
    return {
      videos: {
        forehand: row.forehandVideo,
        backhand: row.backhandVideo,
        serve: row.serveVideo
      },
      matches: (row.matches || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        date: item.date,
        opponent: item.opponent,
        score: item.score,
        result: item.result
      })),
      proofs: row.proofs,
      status: row.status,
      submittedAt: new Date(row.submittedAt).toLocaleString(),
      rejectReason: row.rejectReason || undefined,
      result: row.result
        ? {
            ntrp: row.result.ntrp,
            forehand: row.result.forehand,
            backhand: row.result.backhand,
            serve: row.result.serve,
            comment: row.result.comment,
            expireAt: new Date(row.result.expireAt).toLocaleDateString()
          }
        : undefined
    }
  }
}
