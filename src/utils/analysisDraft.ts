import Taro from '@tarojs/taro'

import type { MediaItem } from '../types/media'

/**
 * 分析草稿：跨页面传递「选中的素材 / 选中的帧」。
 * 用缓存而不是 URL 参数，因为素材对象字段多，且选帧页返回时要带回时间点。
 */

const KEY_DRAFT = 'tennis_analysis_draft'

export interface AnalysisDraft {
  kind: 'action' | 'match'
  media?: MediaItem
  /** 视频动作分析选中的帧时间点（秒） */
  frameTime?: number
  /** 选中帧的缩略图，用于回显 */
  framePreview?: string
  shotType?: string
}

export function getDraft(): AnalysisDraft {
  return Taro.getStorageSync(KEY_DRAFT) || { kind: 'action' }
}

export function setDraft(patch: Partial<AnalysisDraft>) {
  Taro.setStorageSync(KEY_DRAFT, { ...getDraft(), ...patch })
}

export function clearDraft() {
  Taro.removeStorageSync(KEY_DRAFT)
}
