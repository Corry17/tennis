import { Injectable, Logger } from '@nestjs/common'
import { Cron, CronExpression } from '@nestjs/schedule'

import { PrismaService } from '../prisma/prisma.service'

/** 缓存有效期 24 小时，与客户端本地缓存 TTL 保持一致 */
const TTL = 24 * 60 * 60 * 1000

@Injectable()
export class HeadlineService {
  private readonly logger = new Logger('HeadlineService')

  constructor(private readonly prisma: PrismaService) {}

  /** GET /headlines —— 按热度倒序，过期的不返回 */
  async findAll(sport: string) {
    const rows = await this.prisma.headline.findMany({
      where: { sport, expireAt: { gt: new Date() } },
      orderBy: { heat: 'desc' },
      take: 50
    })
    return rows.map(row => ({
      id: row.id,
      title: row.title,
      summary: row.summary,
      sourceUrl: row.sourceUrl,
      source: row.source,
      thumbnail: row.thumbnail,
      heat: row.heat,
      publishedAt: row.publishedAt.toISOString()
    }))
  }

  /**
   * 每 10 分钟抓取一次热点（需求文档 2.2.5）。
   *
   * 尚未实现具体抓取逻辑，原因见需求文档待确认事项：
   * 抓取源与版权方案未定（建议只存标题+摘要+原文链接，或接入有授权的资讯 API）。
   * 抓到数据后调用 upsertMany 入库即可，其余链路（排序/过期/接口）已就绪。
   */
  @Cron(CronExpression.EVERY_10_MINUTES)
  async fetchHotContent() {
    this.logger.log('热点抓取任务触发（抓取源待接入）')
    // TODO: 抓取 → 解析 → 计算 heat → this.upsertMany(items)
  }

  /** 抓取结果入库：按 sourceUrl 去重，重复的更新热度 */
  async upsertMany(
    items: {
      sport: string
      title: string
      summary?: string
      sourceUrl: string
      source?: string
      thumbnail?: string
      publishedAt: Date
      views?: number
      comments?: number
      likes?: number
    }[]
  ) {
    for (const item of items) {
      const heat = this.calcHeat(item)
      const data = {
        sport: item.sport,
        title: item.title,
        summary: item.summary || '',
        source: item.source || '',
        thumbnail: item.thumbnail || '',
        publishedAt: item.publishedAt,
        heat,
        expireAt: new Date(Date.now() + TTL)
      }
      await this.prisma.headline.upsert({
        where: { sourceUrl: item.sourceUrl },
        create: { ...data, sourceUrl: item.sourceUrl },
        update: { heat, expireAt: data.expireAt }
      })
    }
  }

  /**
   * 热度分：互动量加权 + 时间衰减。
   * 半衰期取 12 小时，保证新内容能压过昨天的旧热点。
   */
  private calcHeat(item: {
    publishedAt: Date
    views?: number
    comments?: number
    likes?: number
  }): number {
    const interaction =
      (item.views || 0) * 0.1 + (item.comments || 0) * 3 + (item.likes || 0) * 1
    const hours = (Date.now() - item.publishedAt.getTime()) / 3600000
    const decay = Math.pow(0.5, hours / 12)
    return Number((interaction * decay).toFixed(4))
  }

  /** 每小时清理过期条目，避免表无限增长 */
  @Cron(CronExpression.EVERY_HOUR)
  async cleanExpired() {
    const { count } = await this.prisma.headline.deleteMany({
      where: { expireAt: { lt: new Date() } }
    })
    if (count) this.logger.log(`清理过期热点 ${count} 条`)
  }
}
