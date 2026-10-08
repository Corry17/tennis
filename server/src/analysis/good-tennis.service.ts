import { spawn } from 'child_process'
import { existsSync } from 'fs'
import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'

import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import { UploadService } from '../upload/upload.service'

export interface MatchMetrics {
  /** 带标注的分析视频（OSS 地址） */
  videoUrl: string
  /** 全场位置热力图（OSS 地址） */
  heatmapUrl: string
  /** 全场位置散点图（OSS 地址） */
  scatterUrl: string
  /** 视频时长（秒） */
  duration: number
  /** 网球弹跳点数量 */
  bounces: number
  /** 近端球员跑动距离（米），由逐帧球场坐标累加得出 */
  nearDistance: number
  /** 远端球员跑动距离（米） */
  farDistance: number
  /** 近端球员最高移动速度（米/秒） */
  nearMaxSpeed: number
}

/** 一帧检测记录（结构对应 detections.jsonl，见 tracking/player.py write_detection_record） */
interface DetectionRecord {
  frame: number
  time_sec: number | null
  players: {
    upper: { court: number[] | null; speed: number | null }
    lower: { court: number[] | null; speed: number | null }
  }
}

/**
 * Good-Tennis 比赛视频分析（https://github.com/yo-WASSUP/Good-Tennis）。
 *
 * 环境要求（未满足时 isReady() 返回 false）：
 * - 克隆仓库并 pip install -r requirements.txt
 * - 从其 Releases 下载权重到 weights/
 * - 推荐 NVIDIA GPU，CPU 可跑但极慢
 */
@Injectable()
export class GoodTennisService {
  private readonly logger = new Logger('GoodTennisService')

  constructor(
    private readonly config: ConfigService,
    private readonly upload: UploadService
  ) {}

  isReady(): boolean {
    const root = this.config.get<string>('GOOD_TENNIS_PATH')
    return !!root && existsSync(join(root, 'main.py'))
  }

  /**
   * 分析一段比赛视频。
   * @param videoUrl OSS 上的视频地址，会先下载到临时目录
   * @param courtCorners 球场四个外角点 [[x,y]×4]，由前端引导用户点选；不传则自动检测
   */
  async analyze(videoUrl: string, courtCorners?: number[][]): Promise<MatchMetrics> {
    const root = this.config.get<string>('GOOD_TENNIS_PATH')
    if (!root || !this.isReady()) {
      throw new ServiceUnavailableException(
        '比赛分析暂不可用：服务端未部署 Good-Tennis（需 Python 环境 + 模型权重，推荐 GPU）'
      )
    }

    const workDir = await mkdtemp(join(tmpdir(), 'good-tennis-'))
    try {
      // 1. 下载视频到本地：Good-Tennis 只接受本地路径
      const { buffer } = await this.upload.fetchObject(videoUrl)
      const videoPath = join(workDir, 'input.mp4')
      await writeFile(videoPath, buffer)

      const outputDir = join(workDir, 'output')

      // 2. 球场标注：有四点就写入缓存文件走 manual，避免服务端等待人工点选
      if (courtCorners?.length === 4) {
        await writeFile(
          join(outputDir, 'court_annotations.txt'),
          courtCorners.map(p => `${p[0]},${p[1]}`).join('\n')
        ).catch(() => undefined)
      }

      await this.run(root, videoPath, outputDir, !!courtCorners?.length)

      // 3. 汇总产出
      return this.collectOutputs(outputDir)
    } finally {
      await rm(workDir, { recursive: true, force: true }).catch(() => undefined)
    }
  }

  private run(
    root: string,
    videoPath: string,
    outputDir: string,
    hasCorners: boolean
  ): Promise<void> {
    const python = this.config.get<string>('PYTHON_PATH') || 'python'
    const args = [
      'main.py',
      '--video-path',
      videoPath,
      // 显式指定输出目录，避免去解析 stdout 猜路径
      '--output-dir',
      outputDir,
      // 服务端无显示器，必须关掉 OpenCV 预览窗口
      '--display',
      'false',
      '--language',
      'zh',
      // 生成热力图与散点图
      '--visualize-positions',
      'true',
      // 无音频可减少 ffmpeg 依赖与耗时
      '--audio',
      'false',
      '--court-detection',
      hasCorners ? 'manual' : 'auto'
    ]

    return new Promise((resolve, reject) => {
      const child = spawn(python, args, { cwd: root })
      let stderr = ''

      child.stdout.on('data', chunk => {
        this.logger.debug(chunk.toString().trim().slice(0, 200))
      })
      child.stderr.on('data', chunk => {
        stderr += chunk.toString()
      })

      child.on('error', err => {
        reject(
          new ServiceUnavailableException(`启动分析进程失败：${err.message}`)
        )
      })

      child.on('close', code => {
        if (code !== 0) {
          this.logger.error(`Good-Tennis 退出码 ${code}: ${stderr.slice(-800)}`)
          reject(
            new ServiceUnavailableException('比赛分析失败，请查看服务端日志')
          )
          return
        }
        resolve()
      })
    })
  }

  /**
   * 汇总 Good-Tennis 的产出并转存 OSS。
   *
   * 注意：rally 数与跑动距离并未写入输出文件（只画在视频叠加层上），
   * 所以跑动距离由 detections.jsonl 的逐帧球场坐标自行累加。
   */
  private async collectOutputs(outputDir: string): Promise<MatchMetrics> {
    const metrics: MatchMetrics = {
      videoUrl: '',
      heatmapUrl: '',
      scatterUrl: '',
      duration: 0,
      bounces: 0,
      nearDistance: 0,
      farDistance: 0,
      nearMaxSpeed: 0
    }

    // metadata.json 给出视频信息与各产出物的实际路径
    const metaPath = join(outputDir, 'metadata.json')
    let outputs: Record<string, string> = {}
    if (existsSync(metaPath)) {
      try {
        const meta = JSON.parse(await readFile(metaPath, 'utf-8'))
        metrics.duration = Math.round(meta?.video?.duration_sec || 0)
        outputs = meta?.outputs || {}
      } catch (err) {
        this.logger.warn(`解析 metadata.json 失败：${(err as Error).message}`)
      }
    }

    // 弹跳点
    const bouncePath = outputs.bounce_events || join(outputDir, 'bounce_events.json')
    if (existsSync(bouncePath)) {
      try {
        const events = JSON.parse(await readFile(bouncePath, 'utf-8'))
        metrics.bounces = Array.isArray(events) ? events.length : 0
      } catch {
        /* 弹跳检测是实验功能，解析失败不影响其它指标 */
      }
    }

    // 逐帧球场坐标 → 跑动距离与最高速度
    const detectionsPath = outputs.detections || join(outputDir, 'detections.jsonl')
    if (existsSync(detectionsPath)) {
      const movement = await this.computeMovement(detectionsPath)
      metrics.nearDistance = movement.nearDistance
      metrics.farDistance = movement.farDistance
      metrics.nearMaxSpeed = movement.nearMaxSpeed
    }

    // 标注视频与图表转存 OSS
    metrics.videoUrl = await this.uploadIfExists(
      outputs.video || '',
      'growth',
      'mp4',
      'video/mp4'
    )
    metrics.heatmapUrl = await this.uploadIfExists(
      join(outputDir, 'position_visualizations', 'heatmaps', 'match_heatmap.png'),
      'growth',
      'png',
      'image/png'
    )
    metrics.scatterUrl = await this.uploadIfExists(
      join(outputDir, 'position_visualizations', 'scatter_plots', 'match_scatter.png'),
      'growth',
      'png',
      'image/png'
    )

    return metrics
  }

  /** 累加相邻帧的球场坐标位移得到跑动距离，过滤明显跳变 */
  private async computeMovement(path: string) {
    const content = await readFile(path, 'utf-8')
    let nearDistance = 0
    let farDistance = 0
    let nearMaxSpeed = 0
    let prevNear: number[] | null = null
    let prevFar: number[] | null = null

    /** 单帧位移上限（米）：超出视为检测跳变，丢弃 */
    const MAX_STEP = 1.0

    for (const line of content.split('\n')) {
      if (!line.trim()) continue
      let record: DetectionRecord
      try {
        record = JSON.parse(line)
      } catch {
        continue
      }

      const near = record.players?.lower?.court || null
      const far = record.players?.upper?.court || null

      if (near && prevNear) {
        const step = Math.hypot(near[0] - prevNear[0], near[1] - prevNear[1])
        if (step > 0.02 && step < MAX_STEP) nearDistance += step
      }
      if (far && prevFar) {
        const step = Math.hypot(far[0] - prevFar[0], far[1] - prevFar[1])
        if (step > 0.02 && step < MAX_STEP) farDistance += step
      }

      const speed = record.players?.lower?.speed
      if (typeof speed === 'number' && speed > nearMaxSpeed && speed < 12) {
        nearMaxSpeed = speed
      }

      if (near) prevNear = near
      if (far) prevFar = far
    }

    return {
      nearDistance: Math.round(nearDistance),
      farDistance: Math.round(farDistance),
      nearMaxSpeed: Number(nearMaxSpeed.toFixed(1))
    }
  }

  private async uploadIfExists(
    path: string,
    dir: string,
    ext: string,
    contentType: string
  ): Promise<string> {
    if (!path || !existsSync(path)) return ''
    try {
      const buffer = await readFile(path)
      return this.upload.putObject(dir, ext, buffer, contentType)
    } catch (err) {
      this.logger.warn(`转存 ${path} 失败：${(err as Error).message}`)
      return ''
    }
  }
}
