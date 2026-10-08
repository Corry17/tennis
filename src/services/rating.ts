import Taro from '@tarojs/taro'

import {
  apiCreateRatingApplication,
  apiGetRatingApplication
} from '../api/rating'
import { USE_MOCK } from '../config'
import type {
  MatchRecord,
  RatingApplication,
  RatingVideoKey
} from '../types/rating'
import { uploadFile, uploadFiles } from '../utils/upload'

export type { MatchRecord, RatingApplication, RatingVideoKey }

const KEY_RATING = 'tennis_rating_application'

/** 读取最近一次申请（mock 模式同步读缓存，供页面首屏渲染） */
export function getRatingApplication(): RatingApplication | null {
  return Taro.getStorageSync(KEY_RATING) || null
}

/** 拉取最近一次申请（远端模式含评审结果） */
export async function fetchRatingApplication(): Promise<RatingApplication | null> {
  if (!USE_MOCK) {
    const application = await apiGetRatingApplication()
    if (application) Taro.setStorageSync(KEY_RATING, application)
    return application
  }
  return getRatingApplication()
}

/**
 * 提交评分申请。
 * 远端模式：三段视频与凭证图先直传 OSS，再把地址提交给后端进入评审队列。
 */
export async function submitRatingApplication(
  data: Pick<RatingApplication, 'videos' | 'matches' | 'proofs'>
): Promise<RatingApplication> {
  if (!USE_MOCK) {
    const entries = Object.entries(data.videos) as [RatingVideoKey, string][]
    const videos: Record<string, string> = {}
    for (const [key, path] of entries) {
      videos[key] = /^https?:\/\//.test(path)
        ? path
        : await uploadFile(path, 'rating')
    }
    const proofs = data.proofs.length
      ? await uploadFiles(data.proofs, 'rating')
      : []

    const application = await apiCreateRatingApplication({
      videos,
      matches: data.matches,
      proofs
    })
    Taro.setStorageSync(KEY_RATING, application)
    return application
  }

  await new Promise(resolve => setTimeout(resolve, 500))
  const application: RatingApplication = {
    ...data,
    status: '待审核',
    submittedAt: new Date().toLocaleString()
  }
  Taro.setStorageSync(KEY_RATING, application)
  return application
}
