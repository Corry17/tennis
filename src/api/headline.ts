import { get } from '../utils/request'

/**
 * 热点资讯接口（对应需求文档 2.2.5）。
 * 服务端每 10 分钟抓取一次并按热度排序，客户端拉取后本地缓存 24 小时。
 */

export interface HeadlineItem {
  id: string
  title: string
  summary: string
  /** 原文链接：出于版权考虑，客户端只展示标题摘要，正文跳原站 */
  sourceUrl: string
  source: string
  thumbnail: string
  /** 热度分（阅读/评论/点赞/时间衰减 加权） */
  heat: number
  publishedAt: string
}

export interface HeadlineQuery {
  sport: string
  city?: string
}

/** GET /headlines?sport=&city= —— 已按 heat 倒序 */
export const apiGetHeadlines = (query: HeadlineQuery) =>
  get<HeadlineItem[]>('/headlines', query)
