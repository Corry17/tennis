import { createHmac, randomUUID } from 'crypto'

import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

/** 各业务目录对应的允许后缀，避免上传任意文件 */
const DIR_RULES: Record<string, string[]> = {
  avatar: ['jpg', 'jpeg', 'png', 'webp'],
  post: ['jpg', 'jpeg', 'png', 'webp'],
  rating: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov', 'm4v'],
  growth: ['jpg', 'jpeg', 'png', 'webp', 'mp4', 'mov', 'm4v']
}

/** 签名有效期 10 分钟 */
const POLICY_TTL = 10 * 60 * 1000

@Injectable()
export class UploadService {
  private readonly logger = new Logger('UploadService')

  constructor(private readonly config: ConfigService) {}

  /**
   * 签发阿里云 OSS 直传签名（PostObject 方式）。
   * 客户端拿到签名后直传 OSS，视频不经过业务服务器，避免带宽瓶颈。
   */
  createPolicy(dir: string, fileName: string) {
    const region = this.config.get<string>('OSS_REGION')
    const bucket = this.config.get<string>('OSS_BUCKET')
    const accessKeyId = this.config.get<string>('OSS_ACCESS_KEY_ID')
    const accessKeySecret = this.config.get<string>('OSS_ACCESS_KEY_SECRET')
    const maxSize = Number(this.config.get<string>('OSS_MAX_SIZE')) || 524288000

    if (!region || !bucket || !accessKeyId || !accessKeySecret) {
      throw new InternalServerErrorException('OSS 未配置，请检查环境变量')
    }

    const allowed = DIR_RULES[dir] || DIR_RULES.post
    const ext = (fileName.split('.').pop() || '').toLowerCase()
    if (!allowed.includes(ext)) {
      throw new InternalServerErrorException(
        `${dir} 目录仅允许上传：${allowed.join(', ')}`
      )
    }

    // 按日期分目录，随机文件名避免覆盖与路径猜测
    const date = new Date().toISOString().slice(0, 10)
    const key = `${dir}/${date}/${randomUUID()}.${ext}`
    const expiration = new Date(Date.now() + POLICY_TTL).toISOString()

    const policyDoc = {
      expiration,
      conditions: [
        ['content-length-range', 0, maxSize],
        ['eq', '$key', key]
      ]
    }
    const policy = Buffer.from(JSON.stringify(policyDoc)).toString('base64')
    const signature = createHmac('sha1', accessKeySecret)
      .update(policy)
      .digest('base64')

    const host = `https://${bucket}.${region}.aliyuncs.com`
    const cdnHost = this.config.get<string>('OSS_CDN_HOST')

    return {
      host,
      key,
      policy,
      signature,
      accessKeyId,
      fileUrl: `${cdnHost || host}/${key}`
    }
  }

  /**
   * 服务端直接上传对象（PUT Object）。
   * 用于 AI 产出物：截帧图、Gemini 返回的标注教学图、Good-Tennis 的分析视频与图表。
   */
  async putObject(
    dir: string,
    ext: string,
    buffer: Buffer,
    contentType: string
  ): Promise<string> {
    const { region, bucket, accessKeyId, accessKeySecret, cdnHost } =
      this.requireOssConfig()

    const date = new Date().toISOString().slice(0, 10)
    const key = `${dir}/${date}/${randomUUID()}.${ext}`
    const host = `https://${bucket}.${region}.aliyuncs.com`
    const gmt = new Date().toUTCString()

    // 阿里云 OSS 签名：VERB\nContent-MD5\nContent-Type\nDate\nCanonicalizedResource
    const stringToSign = `PUT\n\n${contentType}\n${gmt}\n/${bucket}/${key}`
    const signature = createHmac('sha1', accessKeySecret)
      .update(stringToSign)
      .digest('base64')

    const res = await fetch(`${host}/${key}`, {
      method: 'PUT',
      headers: {
        'Content-Type': contentType,
        Date: gmt,
        Authorization: `OSS ${accessKeyId}:${signature}`
      },
      // Buffer 转 Uint8Array 以符合 fetch 的 BodyInit 类型
      body: new Uint8Array(buffer)
    })

    if (!res.ok) {
      const detail = await res.text().catch(() => '')
      this.logger.error(`OSS 上传失败 ${res.status}: ${detail.slice(0, 200)}`)
      throw new InternalServerErrorException(`文件上传失败(${res.status})`)
    }

    return `${cdnHost || host}/${key}`
  }

  /** 下载已存储的媒体（供 AI 分析读取原图） */
  async fetchObject(url: string): Promise<{ buffer: Buffer; mimeType: string }> {
    const res = await fetch(url)
    if (!res.ok) {
      throw new InternalServerErrorException(`读取媒体失败(${res.status})`)
    }
    const arrayBuffer = await res.arrayBuffer()
    return {
      buffer: Buffer.from(arrayBuffer),
      mimeType: res.headers.get('content-type') || 'image/jpeg'
    }
  }

  private requireOssConfig() {
    const region = this.config.get<string>('OSS_REGION')
    const bucket = this.config.get<string>('OSS_BUCKET')
    const accessKeyId = this.config.get<string>('OSS_ACCESS_KEY_ID')
    const accessKeySecret = this.config.get<string>('OSS_ACCESS_KEY_SECRET')
    if (!region || !bucket || !accessKeyId || !accessKeySecret) {
      throw new InternalServerErrorException('OSS 未配置，请检查环境变量')
    }
    return {
      region,
      bucket,
      accessKeyId,
      accessKeySecret,
      cdnHost: this.config.get<string>('OSS_CDN_HOST')
    }
  }
}
