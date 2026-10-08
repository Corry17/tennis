import { Injectable, Logger } from '@nestjs/common'

import { GeminiService } from '../analysis/gemini.service'
import { PrismaService } from '../prisma/prisma.service'
import { CheckInDto } from './dto/check-in.dto'

/** 归一到当天 00:00（UTC），与 Prisma @db.Date 对齐 */
function toDateOnly(input: string | Date): Date {
  const d = new Date(input)
  return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()))
}

/** 取某日期所在周的周一（ISO 周） */
function weekStartOf(input: Date): Date {
  const d = toDateOnly(input)
  const day = d.getUTCDay() || 7 // 周日算第 7 天
  d.setUTCDate(d.getUTCDate() - (day - 1))
  return d
}

@Injectable()
export class GrowthService {
  private readonly logger = new Logger('GrowthService')

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService
  ) {}

  /** POST /growth/check-ins —— 同一天重复打卡走更新 */
  async checkIn(userId: string, dto: CheckInDto) {
    const date = toDateOnly(dto.date)
    const data = {
      minutes: dto.minutes ?? 0,
      kind: dto.kind ?? '训练',
      feeling: dto.feeling ?? 3,
      note: dto.note ?? '',
      auto: false
    }
    const record = await this.prisma.checkIn.upsert({
      where: { userId_date: { userId, date } },
      create: { userId, date, ...data },
      update: data
    })
    return this.toClient(record)
  }

  /**
   * 上传素材时自动补一条打卡。
   * 已有手动打卡则不覆盖，避免把用户填的时长和备注冲掉。
   */
  async autoCheckIn(userId: string, when: Date = new Date()) {
    const date = toDateOnly(when)
    const existing = await this.prisma.checkIn.findUnique({
      where: { userId_date: { userId, date } }
    })
    if (existing) return
    await this.prisma.checkIn.create({
      data: { userId, date, auto: true, note: '上传素材自动记录' }
    })
  }

  /** DELETE /growth/check-ins/:date */
  async removeCheckIn(userId: string, dateStr: string) {
    const date = toDateOnly(dateStr)
    await this.prisma.checkIn
      .delete({ where: { userId_date: { userId, date } } })
      .catch(() => undefined)
    return null
  }

  /** GET /growth/calendar?month=YYYY-MM —— 某月打卡与统计 */
  async calendar(userId: string, month: string) {
    const [year, mon] = month.split('-').map(Number)
    const start = new Date(Date.UTC(year, (mon || 1) - 1, 1))
    const end = new Date(Date.UTC(year, mon || 1, 1))

    const records = await this.prisma.checkIn.findMany({
      where: { userId, date: { gte: start, lt: end } },
      orderBy: { date: 'asc' }
    })

    const totalMinutes = records.reduce((sum, r) => sum + r.minutes, 0)
    return {
      month,
      days: records.map(r => this.toClient(r)),
      sessions: records.length,
      totalMinutes,
      /** 截至今天的连续打卡天数 */
      streak: this.calcStreak(records.map(r => r.date))
    }
  }

  /**
   * GET /growth/weekly-report —— 本周（或指定周）周报。
   * 已生成过直接返回；未生成则聚合数据并让 Gemini 写点评。
   */
  async weeklyReport(userId: string, weekStr?: string) {
    const weekStart = weekStr ? toDateOnly(weekStr) : weekStartOf(new Date())
    const cached = await this.prisma.weeklyReport.findUnique({
      where: { userId_weekStart: { userId, weekStart } }
    })
    if (cached) return this.reportToClient(cached)

    const weekEnd = new Date(weekStart)
    weekEnd.setUTCDate(weekEnd.getUTCDate() + 7)
    const prevStart = new Date(weekStart)
    prevStart.setUTCDate(prevStart.getUTCDate() - 7)

    const [thisWeek, lastWeek, analyses] = await Promise.all([
      this.prisma.checkIn.findMany({
        where: { userId, date: { gte: weekStart, lt: weekEnd } }
      }),
      this.prisma.checkIn.count({
        where: { userId, date: { gte: prevStart, lt: weekStart } }
      }),
      this.prisma.analysisTask.findMany({
        where: {
          userId,
          status: 'done',
          kind: 'action',
          createdAt: { gte: weekStart, lt: weekEnd }
        },
        select: { report: true, shotType: true }
      })
    ])

    const sessions = thisWeek.length
    const minutes = thisWeek.reduce((sum, r) => sum + r.minutes, 0)
    const issues = this.collectIssues(analyses)

    const { summary, advice } = await this.buildAdvice({
      sessions,
      minutes,
      sessionDiff: sessions - lastWeek,
      analyses: analyses.length,
      issues
    })

    const saved = await this.prisma.weeklyReport.create({
      data: {
        userId,
        weekStart,
        sessions,
        minutes,
        analyses: analyses.length,
        sessionDiff: sessions - lastWeek,
        issues,
        summary,
        advice
      }
    })
    return this.reportToClient(saved)
  }

  /** 从本周动作分析报告里汇总高频问题 */
  private collectIssues(
    analyses: { report: string; shotType: string }[]
  ): string[] {
    const counter = new Map<string, number>()
    for (const item of analyses) {
      if (!item.report) continue
      try {
        const parsed = JSON.parse(item.report)
        for (const stage of parsed.stages || []) {
          for (const issue of stage.issues || []) {
            const key = `${item.shotType || '击球'}·${issue}`
            counter.set(key, (counter.get(key) || 0) + 1)
          }
        }
      } catch {
        /* 报告可能是纯文本，跳过 */
      }
    }
    return [...counter.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([text, count]) => (count > 1 ? `${text}（${count} 次）` : text))
  }

  /** 让 Gemini 写周报点评；未配置或失败时回退到规则文案 */
  private async buildAdvice(stats: {
    sessions: number
    minutes: number
    sessionDiff: number
    analyses: number
    issues: string[]
  }): Promise<{ summary: string; advice: string[] }> {
    const fallback = this.ruleBasedAdvice(stats)
    if (!stats.sessions && !stats.analyses) return fallback

    try {
      const prompt = `你是一位网球教练。根据本周训练数据写一份简短中文周报。

数据：打球 ${stats.sessions} 次（较上周${stats.sessionDiff >= 0 ? '+' : ''}${stats.sessionDiff} 次），总时长 ${stats.minutes} 分钟，完成 ${stats.analyses} 次动作分析。
本周分析发现的高频问题：${stats.issues.length ? stats.issues.join('；') : '暂无'}

严格输出 JSON，不要加 Markdown 代码块：
{"summary":"一句话总结本周表现（40字内）","advice":["下周训练建议，2~3条，具体可执行"]}`

      const result = await this.gemini.generateText(prompt)
      const parsed = JSON.parse(result)
      return {
        summary: parsed.summary || fallback.summary,
        advice: Array.isArray(parsed.advice) ? parsed.advice : fallback.advice
      }
    } catch (err) {
      this.logger.warn(`周报 AI 生成失败，回退规则文案：${(err as Error).message}`)
      return fallback
    }
  }

  private ruleBasedAdvice(stats: {
    sessions: number
    sessionDiff: number
    issues: string[]
  }) {
    if (!stats.sessions) {
      return {
        summary: '本周还没有打球记录，先约一场吧',
        advice: ['本周安排 1~2 次上场时间', '没有场地时做 15 分钟影子挥拍保持手感']
      }
    }
    const trend =
      stats.sessionDiff > 0
        ? `比上周多打了 ${stats.sessionDiff} 次，节奏在变好`
        : stats.sessionDiff < 0
          ? `比上周少了 ${Math.abs(stats.sessionDiff)} 次，注意保持频率`
          : '与上周持平，保持住'
    return {
      summary: `本周打球 ${stats.sessions} 次，${trend}`,
      advice: stats.issues.length
        ? [`针对「${stats.issues[0]}」做专项练习`, '下周至少上传一次动作视频复查改进效果']
        : ['保持每周 2~3 次的上场频率', '上传一次击球视频做动作分析，建立基线']
    }
  }

  /** 从今天往前数连续打卡天数 */
  private calcStreak(dates: Date[]): number {
    const set = new Set(dates.map(d => toDateOnly(d).getTime()))
    let streak = 0
    const cursor = toDateOnly(new Date())
    while (set.has(cursor.getTime())) {
      streak++
      cursor.setUTCDate(cursor.getUTCDate() - 1)
    }
    return streak
  }

  private toClient(record: any) {
    return {
      date: record.date.toISOString().slice(0, 10),
      minutes: record.minutes,
      kind: record.kind,
      feeling: record.feeling,
      note: record.note,
      auto: record.auto
    }
  }

  private reportToClient(record: any) {
    return {
      weekStart: record.weekStart.toISOString().slice(0, 10),
      sessions: record.sessions,
      minutes: record.minutes,
      analyses: record.analyses,
      sessionDiff: record.sessionDiff,
      issues: record.issues,
      summary: record.summary,
      advice: record.advice
    }
  }
}
