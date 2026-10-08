import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException
} from '@nestjs/common'

import { PrismaService } from '../prisma/prisma.service'
import { UploadService } from '../upload/upload.service'
import { CreateActionAnalysisDto } from './dto/create-analysis.dto'
import { FrameService } from './frame.service'
import { GeminiService } from './gemini.service'
import { GoodTennisService } from './good-tennis.service'

@Injectable()
export class AnalysisService {
  private readonly logger = new Logger('AnalysisService')

  constructor(
    private readonly prisma: PrismaService,
    private readonly gemini: GeminiService,
    private readonly frame: FrameService,
    private readonly goodTennis: GoodTennisService,
    private readonly upload: UploadService
  ) {}

  /** GET /analysis/tasks —— 我的分析记录 */
  async list(userId: string) {
    const rows = await this.prisma.analysisTask.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: { media: { select: { url: true, cover: true, type: true } } }
    })
    return rows.map(row => this.toClient(row))
  }

  /** GET /analysis/tasks/:id —— 客户端轮询此接口获取进度与结果 */
  async findOne(userId: string, id: string) {
    const task = await this.prisma.analysisTask.findFirst({
      where: { id, userId },
      include: { media: { select: { url: true, cover: true, type: true } } }
    })
    if (!task) throw new NotFoundException('分析任务不存在')
    return this.toClient(task)
  }

  /**
   * POST /analysis/frames —— 为视频抽一组候选帧。
   * 客户端在九宫格里选一张再发起分析，不需要先播放视频。
   */
  async createFrames(userId: string, mediaId: string, count = 9) {
    const media = await this.prisma.mediaItem.findFirst({
      where: { id: mediaId, userId, deletedAt: null }
    })
    if (!media) throw new NotFoundException('媒体不存在或已被删除')
    if (media.type !== 'video') {
      throw new BadRequestException('只有视频需要选帧')
    }

    // 时长缺失时给个保底值，避免 step 算成 0
    const duration = media.duration > 0 ? media.duration : 30
    const frames = await this.frame.extractCandidates(media.url, duration, count)

    return Promise.all(
      frames.map(async item => ({
        time: item.time,
        url: await this.upload.putObject('growth', 'jpg', item.buffer, 'image/jpeg')
      }))
    )
  }

  /**
   * POST /analysis/action —— Gemini 动作分析。
   *
   * 立即返回 pending 任务，后台异步处理。
   * 原因：图生图耗时常在 10~60 秒，远超客户端请求超时；客户端拿到 id 后轮询即可。
   */
  async createActionAnalysis(userId: string, dto: CreateActionAnalysisDto) {
    const media = await this.prisma.mediaItem.findFirst({
      where: { id: dto.mediaId, userId, deletedAt: null }
    })
    if (!media) throw new NotFoundException('媒体不存在或已被删除')

    if (media.type === 'video' && dto.frameTime === undefined) {
      throw new BadRequestException('分析视频动作时需要指定截帧时间点')
    }

    const task = await this.prisma.analysisTask.create({
      data: {
        userId,
        mediaId: media.id,
        kind: 'action',
        status: 'pending',
        shotType: dto.shotType ?? '',
        frameTime: dto.frameTime ?? null
      }
    })

    // 不 await：让请求立即返回，后台继续跑
    this.runActionAnalysis(task.id, media, dto).catch(err => {
      this.logger.error(`动作分析任务 ${task.id} 失败：${err.message}`)
    })

    return { id: task.id, status: task.status }
  }

  /** 后台执行动作分析：截帧 → 上传 → Gemini 文字点评 + 标注图 → 落库 */
  private async runActionAnalysis(
    taskId: string,
    media: { id: string; type: string; url: string },
    dto: CreateActionAnalysisDto
  ) {
    await this.prisma.analysisTask.update({
      where: { id: taskId },
      data: { status: 'running' }
    })

    try {
      let buffer: Buffer
      let mimeType = 'image/jpeg'

      if (media.type === 'video') {
        // 小程序端无法截帧，这里按前端上报的秒数用 ffmpeg 抽帧
        buffer = await this.frame.extract(media.url, dto.frameTime!)
      } else {
        const fetched = await this.upload.fetchObject(media.url)
        buffer = fetched.buffer
        mimeType = fetched.mimeType
      }

      // 参与分析的原图也存一份，方便报告页做前后对比
      const inputImage = await this.upload.putObject(
        'growth',
        mimeType.includes('png') ? 'png' : 'jpg',
        buffer,
        mimeType
      )

      // 文字点评与标注图互不依赖，并发请求缩短等待
      const [report, annotated] = await Promise.all([
        this.gemini.analyzeText(buffer, mimeType, dto.shotType),
        this.gemini.annotateImage(buffer, mimeType, dto.shotType)
      ])

      let outputImage = ''
      if (annotated) {
        outputImage = await this.upload.putObject(
          'growth',
          annotated.mimeType.includes('png') ? 'png' : 'jpg',
          annotated.buffer,
          annotated.mimeType
        )
      }

      await this.prisma.analysisTask.update({
        where: { id: taskId },
        data: {
          status: 'done',
          inputImage,
          outputImage,
          report: JSON.stringify(report),
          finishedAt: new Date()
        }
      })
    } catch (err) {
      await this.prisma.analysisTask.update({
        where: { id: taskId },
        data: {
          status: 'failed',
          errorMsg: (err as Error).message,
          finishedAt: new Date()
        }
      })
      throw err
    }
  }

  /**
   * POST /analysis/match —— Good-Tennis 比赛分析。
   * 同样异步：整段视频的 CV 流水线通常需要数分钟。
   */
  async createMatchAnalysis(userId: string, mediaId: string) {
    const media = await this.prisma.mediaItem.findFirst({
      where: { id: mediaId, userId, deletedAt: null }
    })
    if (!media) throw new NotFoundException('媒体不存在或已被删除')
    if (media.type !== 'video') {
      throw new BadRequestException('比赛分析只支持视频')
    }

    const task = await this.prisma.analysisTask.create({
      data: { userId, mediaId, kind: 'match', status: 'pending' }
    })

    this.runMatchAnalysis(task.id, media.url).catch(err => {
      this.logger.error(`比赛分析任务 ${task.id} 失败：${err.message}`)
    })

    return { id: task.id, status: task.status }
  }

  private async runMatchAnalysis(taskId: string, videoUrl: string) {
    await this.prisma.analysisTask.update({
      where: { id: taskId },
      data: { status: 'running' }
    })

    try {
      if (!this.goodTennis.isReady()) {
        throw new Error(
          '服务端未部署 Good-Tennis 分析环境（需 Python + 模型权重，推荐 GPU），请联系管理员'
        )
      }
      const metrics = await this.goodTennis.analyze(videoUrl)

      await this.prisma.analysisTask.update({
        where: { id: taskId },
        data: {
          status: 'done',
          metrics: metrics as any,
          finishedAt: new Date()
        }
      })
    } catch (err) {
      await this.prisma.analysisTask.update({
        where: { id: taskId },
        data: {
          status: 'failed',
          errorMsg: (err as Error).message,
          finishedAt: new Date()
        }
      })
      throw err
    }
  }

  private toClient(row: any) {
    let report: any = null
    if (row.report) {
      try {
        report = JSON.parse(row.report)
      } catch {
        report = { summary: row.report, stages: [], drills: [] }
      }
    }
    return {
      id: row.id,
      mediaId: row.mediaId,
      kind: row.kind,
      status: row.status,
      shotType: row.shotType,
      frameTime: row.frameTime,
      inputImage: row.inputImage,
      outputImage: row.outputImage,
      report,
      metrics: row.metrics,
      errorMsg: row.errorMsg,
      createdAt: row.createdAt,
      mediaUrl: row.media?.url || '',
      mediaType: row.media?.type || ''
    }
  }
}
