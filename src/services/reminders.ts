import { isLoggedIn } from '../utils/storage'
import { boundedText, localId, readLocal, requireLocalLogin, saveLocal } from './localData'

export interface ReminderRule {
  frequency: 'daily' | 'weekly' | 'interval'
  time: string
  weekdays: number[]
  intervalDays: number
  startDate: string
  message: string
  enabled: boolean
}
export interface Reminder extends ReminderRule { id: string; nextAt: number }
const KEY = 'tennis_reminders_v1'
const DAY = 86400000

export function localDate(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}
function dateParts(value: string): Date {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error('起始日期格式不正确')
  const [y, m, d] = value.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  if (localDate(date) !== value) throw new Error('起始日期不存在')
  return date
}
function validate(rule: ReminderRule): void {
  if (!['daily', 'weekly', 'interval'].includes(rule.frequency)) throw new Error('请选择提醒频率')
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(rule.time)) throw new Error('提醒时间不正确')
  dateParts(rule.startDate)
  boundedText(rule.message, '提醒文案', 60)
  if (!Array.isArray(rule.weekdays) || rule.weekdays.some(d => !Number.isInteger(d) || d < 0 || d > 6) || (rule.frequency === 'weekly' && !rule.weekdays.length)) throw new Error('请至少选择一个有效星期')
  if (!Number.isInteger(rule.intervalDays) || rule.intervalDays < 1 || rule.intervalDays > 30) throw new Error('提醒间隔需为1～30天')
}

/** 按本地日历计算，跨夏令时不能直接加 24 小时。 */
export function nextReminderAt(rule: ReminderRule, after = Date.now()): number {
  validate(rule)
  const start = dateParts(rule.startDate)
  const current = new Date(Math.max(start.getTime(), after))
  const [hours, minutes] = rule.time.split(':').map(Number)
  const serial = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY
  for (let offset = 0; offset <= 31; offset++) {
    const date = new Date(current.getFullYear(), current.getMonth(), current.getDate() + offset, hours, minutes)
    if (date.getTime() < after) continue
    if (rule.frequency === 'weekly' && !rule.weekdays.includes(date.getDay())) continue
    if (rule.frequency === 'interval' && (serial(date) - serial(start)) % rule.intervalDays !== 0) continue
    return date.getTime()
  }
  throw new Error('无法计算下次提醒时间')
}

export function getReminders(): Reminder[] {
  const raw = readLocal(KEY)
  if (!Array.isArray(raw)) return []
  return raw.filter(r => {
    if (!r || typeof r.id !== 'string' || !Number.isFinite(r.nextAt)) return false
    try { validate(r); return true } catch { return false }
  }).sort((a, b) => a.nextAt - b.nextAt)
}

export function saveReminder(rule: ReminderRule, id?: string, now = Date.now()): Reminder {
  requireLocalLogin()
  validate(rule)
  const list = getReminders()
  if (id && !list.some(r => r.id === id)) throw new Error('提醒已删除，请重新创建')
  if (!id && list.length >= 20) throw new Error('最多设置20条提醒')
  const reminder: Reminder = { ...rule, message: rule.message.trim(), weekdays: Array.from(new Set(rule.weekdays)), id: id || localId('reminder'), nextAt: nextReminderAt(rule, now) }
  saveLocal(KEY, [...list.filter(r => r.id !== id), reminder])
  return reminder
}

export function toggleReminder(id: string, enabled: boolean, now = Date.now()): void {
  requireLocalLogin()
  const list = getReminders()
  const target = list.find(r => r.id === id)
  if (!target) throw new Error('提醒不存在')
  target.enabled = enabled
  if (enabled) target.nextAt = nextReminderAt(target, now)
  saveLocal(KEY, list)
}

export function deleteReminder(id: string): void {
  requireLocalLogin()
  saveLocal(KEY, getReminders().filter(r => r.id !== id))
}

export function getDueReminders(now = Date.now()): Reminder[] {
  if (!isLoggedIn()) return []
  return getReminders().filter(r => r.enabled && r.nextAt <= now)
}

/** 仅确认当前显示的周期；编辑过的提醒不被旧弹窗覆盖。 */
export function acknowledgeReminder(id: string, occurrence: number, now = Date.now()): void {
  requireLocalLogin()
  const list = getReminders()
  const target = list.find(r => r.id === id)
  if (!target || target.nextAt !== occurrence) return
  target.nextAt = nextReminderAt(target, now + 1)
  saveLocal(KEY, list)
}
