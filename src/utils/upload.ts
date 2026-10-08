import Taro from '@tarojs/taro'

import { USE_MOCK } from '../config'
import { get } from './request'

/**
 * 阿里云 OSS 直传签名（由后端签发）。
 * 视频体积大，走「客户端直传 OSS」而不是经由业务服务器转发，
 * 可避免服务器带宽瓶颈与请求体大小限制。
 */
export interface OssPolicy {
  /** OSS 上传地址，如 https://bucket.oss-cn-shenzhen.aliyuncs.com */
  host: string
  /** 服务端分配的对象 key（含目录与随机文件名） */
  key: string
  policy: string
  signature: string
  accessKeyId: string
  /** 上传成功后的可访问地址（CDN 域名） */
  fileUrl: string
}

export type UploadDir = 'avatar' | 'post' | 'rating' | 'growth'

/** 上传超时：视频较大，给 5 分钟 */
const UPLOAD_TIMEOUT = 5 * 60 * 1000

/**
 * 上传单个文件，返回可访问的远端地址。
 *
 * mock 模式下直接返回本地临时路径（仅当次会话内有效，重启即失效），
 * 这也是原型阶段图片/视频会「丢失」的原因，接后端后由 OSS 地址替代。
 */
export async function uploadFile(
  filePath: string,
  dir: UploadDir,
  onProgress?: (percent: number) => void
): Promise<string> {
  if (USE_MOCK) {
    onProgress?.(100)
    return filePath
  }

  const fileName = filePath.split('/').pop() || `${Date.now()}`
  const policy = await get<OssPolicy>('/upload/oss-policy', { dir, fileName })

  return new Promise((resolve, reject) => {
    const task = Taro.uploadFile({
      url: policy.host,
      filePath,
      name: 'file',
      timeout: UPLOAD_TIMEOUT,
      formData: {
        key: policy.key,
        policy: policy.policy,
        OSSAccessKeyId: policy.accessKeyId,
        signature: policy.signature,
        success_action_status: '200'
      },
      success: res => {
        if (res.statusCode === 200) {
          resolve(policy.fileUrl)
        } else {
          reject(new Error(`上传失败(${res.statusCode})`))
        }
      },
      fail: err => reject(new Error(err.errMsg || '上传失败'))
    })

    if (onProgress) {
      task.progress?.(res => onProgress(res.progress))
    }
  })
}

/** 批量上传，任一失败则整体失败 */
export async function uploadFiles(
  filePaths: string[],
  dir: UploadDir
): Promise<string[]> {
  const urls: string[] = []
  for (const path of filePaths) {
    urls.push(await uploadFile(path, dir))
  }
  return urls
}
