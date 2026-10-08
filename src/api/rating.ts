import type { MatchRecord, RatingApplication } from '../types/rating'
import { get, post } from '../utils/request'

/** 评分申请相关接口 */

export interface CreateRatingPayload {
  /** 三段动作视频的 OSS 地址 */
  videos: Record<string, string>
  matches: MatchRecord[]
  /** 比赛凭证图片的 OSS 地址 */
  proofs: string[]
}

/** GET /rating/application —— 最近一次申请（含评审结果） */
export const apiGetRatingApplication = () =>
  get<RatingApplication | null>('/rating/application')

/** POST /rating/applications */
export const apiCreateRatingApplication = (payload: CreateRatingPayload) =>
  post<RatingApplication>('/rating/applications', payload)
