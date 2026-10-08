import { spawn } from 'child_process'

import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

/**
 * 视频截帧。
 *
 * 为什么放在服务端：小程序端没有「把 video 当前画面绘制到 canvas」的能力
 * （H5 可以，微信/支付宝小程序不行），所以由前端上报播放进度秒数，
 * 服务端用 ffmpeg 从 OSS 上的视频直接抽帧，不必先整段下载。
 */
@Injectable()
export class FrameService {
  private readonly logger = new Logger('FrameService')

  constructor(private readonly config: ConfigService) {}

  /** 抽取指定时间点的一帧，返回 JPEG buffer */
  async extract(videoUrl: string, seconds: number): Promise<Buffer> {
    return this.runFfmpeg(videoUrl, seconds, 2)
  }

  /**
   * 等间隔抽取多张候选帧，供用户在九宫格里选“哪一帧要分析”。
   * 这样就不需要先把视频播一遍再暂停（小程序本来也拿不到画面）。
   * 缩略图降到宽 480 减少传输量，真正分析时再抽高清帧。
   */
  async extractCandidates(
    videoUrl: string,
    duration: number,
    count = 9
  ): Promise<{ time: number; buffer: Buffer }[]> {
    // 首尾各留 5% 余量，避开黑场与结尾静帧
    const start = duration * 0.05
    const span = duration * 0.9
    const step = count > 1 ? span / (count - 1) : 0

    const frames: { time: number; buffer: Buffer }[] = []
    for (let i = 0; i < count; i++) {
      const time = Number((start + step * i).toFixed(2))
      try {
        frames.push({
          time,
          buffer: await this.runFfmpeg(videoUrl, time, 6, 480)
        })
      } catch (err) {
        // 单帧失败不中断整体，能抽几张就先给几张
        this.logger.warn(`候选帧 ${time}s 抽取失败：${(err as Error).message}`)
      }
    }

    if (!frames.length) {
      throw new ServiceUnavailableException('候选帧抽取失败，请检查视频是否可访问')
    }
    return frames
  }

  private runFfmpeg(
    videoUrl: string,
    seconds: number,
    quality: number,
    width?: number
  ): Promise<Buffer> {
    const bin = this.config.get<string>('FFMPEG_PATH') || 'ffmpeg'
    const args = [
      // -ss 放在 -i 前面走关键帧快速定位，长视频也能秒级响应
      '-ss',
      String(Math.max(0, seconds)),
      '-i',
      videoUrl,
      '-frames:v',
      '1',
      '-q:v',
      String(quality),
      ...(width ? ['-vf', `scale=${width}:-2`] : []),
      '-f',
      'image2',
      'pipe:1'
    ]

    return new Promise((resolve, reject) => {
      const child = spawn(bin, args)
      const chunks: Buffer[] = []
      let stderr = ''

      child.stdout.on('data', chunk => chunks.push(chunk))
      child.stderr.on('data', chunk => {
        stderr += chunk.toString()
      })

      child.on('error', err => {
        const message = (err as NodeJS.ErrnoException).code === 'ENOENT'
          ? '截帧失败：服务端未安装 ffmpeg，请安装后重试'
          : `截帧失败：${err.message}`
        this.logger.error(message)
        reject(new ServiceUnavailableException(message))
      })

      child.on('close', code => {
        if (code !== 0 || !chunks.length) {
          this.logger.error(`ffmpeg 退出码 ${code}: ${stderr.slice(-400)}`)
          reject(new ServiceUnavailableException('截帧失败，请检查视频是否可访问'))
          return
        }
        resolve(Buffer.concat(chunks))
      })
    })
  }
}
