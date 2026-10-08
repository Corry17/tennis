/** 成长记录：媒体库与 AI 分析相关类型 */

export interface MediaFolder {
  id: string
  name: string
  /** 默认文件夹「网球高手」，不可删除/重命名 */
  isDefault: boolean
  /** 文件夹内媒体数量 */
  count: number
  /** 封面（取最新一条媒体） */
  cover: string
}

export type MediaType = 'video' | 'image'

export interface MediaAnalysisRef {
  id: string
  kind: AnalysisKind
  status: AnalysisStatus
}

export interface MediaItem {
  id: string
  folderId: string
  type: MediaType
  /** OSS 地址（mock 模式下为本地临时路径） */
  url: string
  cover: string
  title: string
  /** 视频时长（秒） */
  duration: number
  size: number
  createdAt: string
  /** 该媒体已有的分析任务 */
  analyses: MediaAnalysisRef[]
}

/** action：Gemini 动作分析；match：Good-Tennis 比赛分析 */
export type AnalysisKind = 'action' | 'match'

export type AnalysisStatus = 'pending' | 'running' | 'done' | 'failed'

/** 动作类型，与需求文档 2.3 的六个技术分类一致 */
export const SHOT_TYPES = [
  '正手击球',
  '反手击球',
  '发球',
  '截击',
  '高压',
  '切削'
]

/** 三阶段点评（准备 / 击球 / 结束） */
export interface AnalysisStage {
  name: string
  issues: string[]
  goods: string[]
  advice: string[]
}

export interface AnalysisReport {
  summary: string
  stages: AnalysisStage[]
  drills: string[]
}

/** Good-Tennis 输出的结构化指标 */
export interface MatchMetrics {
  /** 带标注的分析视频 */
  videoUrl: string
  /** 全场位置热力图 */
  heatmapUrl: string
  /** 全场位置散点图 */
  scatterUrl: string
  /** 视频时长（秒） */
  duration: number
  /** 网球弹跳点数量 */
  bounces: number
  /** 近端（本方）球员跑动距离（米） */
  nearDistance: number
  /** 远端（对手）球员跑动距离（米） */
  farDistance: number
  /** 近端球员最高移动速度（米/秒） */
  nearMaxSpeed: number
}

export interface AnalysisTask {
  id: string
  mediaId: string
  kind: AnalysisKind
  status: AnalysisStatus
  shotType: string
  /** 视频截帧时间点（秒） */
  frameTime: number | null
  /** 参与分析的原图 */
  inputImage: string
  /** Gemini 生成的标注教学图 */
  outputImage: string
  report: AnalysisReport | null
  metrics: MatchMetrics | null
  errorMsg: string | null
  createdAt: string
  mediaUrl: string
  mediaType: string
}

export const STATUS_TEXT: Record<AnalysisStatus, string> = {
  pending: '排队中',
  running: '分析中',
  done: '已完成',
  failed: '失败'
}
