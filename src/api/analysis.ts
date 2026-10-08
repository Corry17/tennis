import type { AnalysisTask } from '../types/media'
import { get, post } from '../utils/request'

/** AI 分析接口 */

export interface CreateActionPayload {
  mediaId: string
  /** 动作类型，提高点评准确性 */
  shotType?: string
  /** 视频截帧时间点（秒）；媒体为视频时必填 */
  frameTime?: number
}

/** POST /analysis/action —— Gemini 动作分析，立即返回 pending 任务 */
export const apiCreateActionAnalysis = (payload: CreateActionPayload) =>
  post<{ id: string; status: string }>('/analysis/action', payload)

/** POST /analysis/match —— Good-Tennis 比赛分析 */
export const apiCreateMatchAnalysis = (mediaId: string) =>
  post<{ id: string; status: string }>('/analysis/match', { mediaId })

/** 候选帧 */
export interface CandidateFrame {
  /** 在视频中的时间点（秒） */
  time: number
  /** 缩略图地址 */
  url: string
}

/** POST /analysis/frames —— 为视频抽一组候选帧，用户选一张再分析 */
export const apiCreateFrames = (mediaId: string, count?: number) =>
  post<CandidateFrame[]>('/analysis/frames', { mediaId, count })

/** GET /analysis/tasks/:id —— 轮询进度与结果 */
export const apiGetAnalysisTask = (id: string) =>
  get<AnalysisTask>(`/analysis/tasks/${id}`)

/** GET /analysis/tasks —— 我的分析记录 */
export const apiGetAnalysisTasks = () => get<AnalysisTask[]>('/analysis/tasks')
