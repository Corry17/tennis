import { get, post, del } from '../utils/request'

/** 成长记录：打卡日历与周报 */

export interface CheckIn {
  /** YYYY-MM-DD */
  date: string
  minutes: number
  kind: string
  /** 自评状态 1~5 */
  feeling: number
  note: string
  /** 是否由上传素材自动生成 */
  auto: boolean
}

export interface CalendarResult {
  month: string
  days: CheckIn[]
  sessions: number
  totalMinutes: number
  /** 连续打卡天数 */
  streak: number
}

export interface WeeklyReport {
  weekStart: string
  sessions: number
  minutes: number
  analyses: number
  /** 与上周对比的次数差 */
  sessionDiff: number
  issues: string[]
  summary: string
  advice: string[]
}

/** GET /growth/calendar?month=YYYY-MM */
export const apiGetCalendar = (month: string) =>
  get<CalendarResult>('/growth/calendar', { month })

/** POST /growth/check-ins */
export const apiCheckIn = (payload: {
  date: string
  minutes?: number
  kind?: string
  feeling?: number
  note?: string
}) => post<CheckIn>('/growth/check-ins', payload)

/** DELETE /growth/check-ins/:date */
export const apiRemoveCheckIn = (date: string) =>
  del<null>(`/growth/check-ins/${date}`)

/** GET /growth/weekly-report */
export const apiGetWeeklyReport = (week?: string) =>
  get<WeeklyReport>('/growth/weekly-report', week ? { week } : undefined)
