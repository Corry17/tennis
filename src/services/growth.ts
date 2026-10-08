import Taro from '@tarojs/taro'

import {
  apiCheckIn,
  apiGetCalendar,
  apiGetWeeklyReport,
  apiRemoveCheckIn,
  CalendarResult,
  CheckIn,
  WeeklyReport
} from '../api/growth'
import { USE_MOCK } from '../config'
import { fetchAnalysisTasks } from './analysis'

export type { CalendarResult, CheckIn, WeeklyReport }

export const CHECK_IN_KINDS = ['训练', '单打', '双打', '比赛', '体能']

const KEY_CHECKINS = 'tennis_check_ins'

/* ---------------- 日期工具 ---------------- */

/** 本地日期转 YYYY-MM-DD（不用 toISOString，避免时区偏移到前一天） */
export function toDateStr(date: Date): string {
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${m}-${d}`
}

/** 取某日期所在周的周一 */
export function weekStartOf(date: Date): Date {
  const d = new Date(date)
  const day = d.getDay() || 7
  d.setDate(d.getDate() - (day - 1))
  d.setHours(0, 0, 0, 0)
  return d
}

/* ---------------- mock 存储 ---------------- */

function readCheckIns(): CheckIn[] {
  return Taro.getStorageSync(KEY_CHECKINS) || []
}

function writeCheckIns(list: CheckIn[]) {
  Taro.setStorageSync(KEY_CHECKINS, list)
}

/* ---------------- 打卡 ---------------- */

/** 本周已打球天数（同步，首页 Hero 用） */
export function getThisWeekDays(): number {
  const start = toDateStr(weekStartOf(new Date()))
  return readCheckIns().filter(item => item.date >= start).length
}

export async function fetchCalendar(month: string): Promise<CalendarResult> {
  if (!USE_MOCK) return apiGetCalendar(month)

  const days = readCheckIns()
    .filter(item => item.date.startsWith(month))
    .sort((a, b) => a.date.localeCompare(b.date))

  return {
    month,
    days,
    sessions: days.length,
    totalMinutes: days.reduce((sum, item) => sum + item.minutes, 0),
    streak: calcStreak(readCheckIns().map(item => item.date))
  }
}

export async function saveCheckIn(payload: {
  date: string
  minutes?: number
  kind?: string
  feeling?: number
  note?: string
}): Promise<CheckIn> {
  if (!USE_MOCK) return apiCheckIn(payload)

  const record: CheckIn = {
    date: payload.date,
    minutes: payload.minutes ?? 0,
    kind: payload.kind ?? '训练',
    feeling: payload.feeling ?? 3,
    note: payload.note ?? '',
    auto: false
  }
  // 一天一条，重复打卡走覆盖
  const list = readCheckIns().filter(item => item.date !== payload.date)
  writeCheckIns([...list, record])
  return record
}

export async function removeCheckIn(date: string): Promise<void> {
  if (!USE_MOCK) {
    await apiRemoveCheckIn(date)
    return
  }
  writeCheckIns(readCheckIns().filter(item => item.date !== date))
}

/** 上传素材时自动补打卡（远端由服务端完成，这里只处理 mock） */
export function autoCheckIn(date = new Date()) {
  if (!USE_MOCK) return
  const key = toDateStr(date)
  if (readCheckIns().some(item => item.date === key)) return
  writeCheckIns([
    ...readCheckIns(),
    {
      date: key,
      minutes: 0,
      kind: '训练',
      feeling: 3,
      note: '上传素材自动记录',
      auto: true
    }
  ])
}

/* ---------------- 周报 ---------------- */

export async function fetchWeeklyReport(week?: string): Promise<WeeklyReport> {
  if (!USE_MOCK) return apiGetWeeklyReport(week)

  const start = week ? new Date(week) : weekStartOf(new Date())
  const end = new Date(start)
  end.setDate(end.getDate() + 7)

  const all = readCheckIns()
  const inRange = (from: Date, to: Date) =>
    all.filter(item => {
      const d = new Date(item.date)
      return d >= from && d < to
    })

  const prevStart = new Date(start)
  prevStart.setDate(prevStart.getDate() - 7)

  const thisWeek = inRange(start, end)
  const lastWeek = inRange(prevStart, start)
  const tasks = await fetchAnalysisTasks()
  const doneAnalyses = tasks.filter(t => t.status === 'done' && t.kind === 'action')

  const issues = collectIssues(doneAnalyses)
  const sessionDiff = thisWeek.length - lastWeek.length

  return {
    weekStart: toDateStr(start),
    sessions: thisWeek.length,
    minutes: thisWeek.reduce((sum, item) => sum + item.minutes, 0),
    analyses: doneAnalyses.length,
    sessionDiff,
    issues,
    summary: buildMockSummary(thisWeek.length, sessionDiff),
    advice: issues.length
      ? [`针对「${issues[0]}」做专项练习`, '下周至少上传一次动作视频复查改进效果']
      : ['保持每周 2~3 次的上场频率', '上传一次击球视频做动作分析，建立基线']
  }
}

/** 从动作分析报告里汇总高频问题 */
function collectIssues(tasks: { report: any; shotType: string }[]): string[] {
  const counter = new Map<string, number>()
  for (const task of tasks) {
    for (const stage of task.report?.stages || []) {
      for (const issue of stage.issues || []) {
        const key = `${task.shotType || '击球'}·${issue}`
        counter.set(key, (counter.get(key) || 0) + 1)
      }
    }
  }
  return [...counter.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([text, count]) => (count > 1 ? `${text}（${count} 次）` : text))
}

function buildMockSummary(sessions: number, diff: number): string {
  if (!sessions) return '本周还没有打球记录，先约一场吧'
  const trend =
    diff > 0
      ? `比上周多打了 ${diff} 次，节奏在变好`
      : diff < 0
        ? `比上周少了 ${Math.abs(diff)} 次，注意保持频率`
        : '与上周持平，保持住'
  return `本周打球 ${sessions} 次，${trend}`
}

/** 从今天往前数连续打卡天数 */
function calcStreak(dates: string[]): number {
  const set = new Set(dates)
  let streak = 0
  const cursor = new Date()
  while (set.has(toDateStr(cursor))) {
    streak++
    cursor.setDate(cursor.getDate() - 1)
  }
  return streak
}
