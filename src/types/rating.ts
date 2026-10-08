/** 评分申请相关类型（需求文档 2.1.2） */

export type RatingVideoKey = 'forehand' | 'backhand' | 'serve'

export interface MatchRecord {
  id: string
  /** 比赛名称 */
  name: string
  /** 比赛日期 */
  date: string
  /** 对手（可附对手评分） */
  opponent: string
  /** 比分，如 6-4 / 3-6 / 7-5 */
  score: string
  /** 胜负 */
  result: '胜' | '负' | ''
}

export type RatingStatus = '待审核' | '审核中' | '已完成' | '已驳回'

/** 评审结果（人工评审后由后端写入） */
export interface RatingResult {
  /** NTRP 总评 */
  ntrp: string
  /** 单项评分 1~10 */
  forehand: number
  backhand: number
  serve: number
  /** 文字评语 */
  comment: string
  /** 有效期至 */
  expireAt: string
}

export interface RatingApplication {
  /** 三段动作视频地址 */
  videos: Record<RatingVideoKey, string>
  /** 比赛记录（可选加分项） */
  matches: MatchRecord[]
  /** 比赛凭证图片 */
  proofs: string[]
  status: RatingStatus
  submittedAt: string
  /** 驳回原因（status 为已驳回时返回） */
  rejectReason?: string
  /** 评审结果（status 为已完成时返回） */
  result?: RatingResult
}
