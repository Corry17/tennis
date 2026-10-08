import type { CheckIn } from '../api/growth'
import { isLoggedIn } from '../utils/storage'
import { fetchCalendar, toDateStr, weekStartOf } from './growth'
import { getLearningLibrary, LearningItem } from './learning'
import { getMeetups, Meetup } from './meetup'
import { getReminders, Reminder } from './reminders'

interface HomeSources {
  loggedIn: boolean
  checkIns?: Array<Pick<CheckIn, 'date' | 'minutes'>>
  meetups?: Meetup[]
  reminders?: Reminder[]
  learning?: ReturnType<typeof getLearningLibrary>
}

/** 首页只投影已有数据，不生成演示统计，不自动打卡或报名。 */
export function buildHomeOverview(source: HomeSources, now = Date.now()) {
  const today = toDateStr(new Date(now))
  const start = weekStartOf(new Date(now))
  const records = new Map<string, number>()
  if (source.loggedIn) {
    for (const record of source.checkIns || []) {
      if (record?.date <= today) records.set(record.date, Number.isFinite(record.minutes) ? Math.max(0, record.minutes) : 0)
    }
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = new Date(start)
    day.setDate(start.getDate() + i)
    const date = toDateStr(day)
    return { date, day: day.getDate(), label: ['一', '二', '三', '四', '五', '六', '日'][i], today: date === today, checked: records.has(date), minutes: records.get(date) || 0 }
  })
  const meetups = (source.loggedIn ? source.meetups || [] : [])
    .filter(m => m && !m.demo && m.status !== 'cancelled' && (m.endsAt || 0) > now)
  const upcoming = meetups.filter(m => m.mine || m.joined || m.application === 'confirmed')
    .sort((a, b) => (a.startsAt || 0) - (b.startsAt || 0))
  const reminders = (source.loggedIn ? source.reminders || [] : []).filter(r => r?.enabled && Number.isFinite(r.nextAt)).sort((a, b) => a.nextAt - b.nextAt)
  const visible = new Set((source.learning?.collections || []).filter(c => !c.hidden).map(c => c.id))
  const learning = (source.loggedIn ? source.learning?.items || [] : []).filter(i => i && visible.has(i.collectionId))
    .sort((a, b) => (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0) || b.createdAt - a.createdAt)
  return {
    week,
    trainingDays: week.filter(d => d.checked).length,
    trainingMinutes: week.reduce((sum, d) => sum + d.minutes, 0),
    nextMeetup: upcoming[0] || null,
    pendingApplications: meetups.filter(m => m.application === 'pending').length,
    pendingReviews: meetups.filter(m => m.mine).reduce((sum, m) => sum + (m.members || []).filter(v => v.status === 'pending').length, 0),
    nextReminder: reminders[0] || null,
    overdueReminders: reminders.filter(r => r.nextAt <= now).length,
    recentLearning: (learning[0] || null) as LearningItem | null
  }
}
export type HomeOverview = ReturnType<typeof buildHomeOverview>

export async function fetchHomeOverview(now = Date.now()): Promise<HomeOverview> {
  if (!isLoggedIn()) return buildHomeOverview({ loggedIn: false }, now)
  const start = weekStartOf(new Date(now))
  const months = Array.from(new Set([toDateStr(start).slice(0, 7), toDateStr(new Date(now)).slice(0, 7)]))
  const calendars = await Promise.all(months.map(fetchCalendar))
  // 请求过程中退出登录时不返回本机个人信息。
  if (!isLoggedIn()) return buildHomeOverview({ loggedIn: false }, now)
  return buildHomeOverview({ loggedIn: true, checkIns: calendars.flatMap(c => c.days), meetups: getMeetups('全部'), reminders: getReminders(), learning: getLearningLibrary() }, now)
}
