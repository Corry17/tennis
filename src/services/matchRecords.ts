import { boundedText, localId, readLocal, requireLocalLogin, saveLocal } from './localData'
import { localDate } from './reminders'

export interface PersonalMatchInput {
  opponent: string; partner: string; date: string; court: string
  format: 'singles' | 'doubles'; score: string; result: 'win' | 'loss' | 'unfinished'; note: string
}
export interface PersonalMatch extends PersonalMatchInput { id: string; updatedAt: number }
const KEY = 'tennis_matches_personal'

function validate(data: PersonalMatchInput): PersonalMatchInput {
  if (!['win', 'loss', 'unfinished'].includes(data.result)) throw new Error('请选择比赛结果')
  if (!['singles', 'doubles'].includes(data.format)) throw new Error('请选择单打或双打')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error('比赛日期格式错误')
  const [y, m, d] = data.date.split('-').map(Number)
  if (localDate(new Date(y, m - 1, d)) !== data.date || data.date > localDate()) throw new Error('比赛日期应为有效的已发生日期')
  return { ...data, opponent: boundedText(data.opponent, '对手', 40), partner: boundedText(data.partner, '双打搭档', 40, data.format !== 'doubles'),
    court: boundedText(data.court, '球场', 60, true), score: boundedText(data.score, '比分', 40, data.result === 'unfinished'), note: boundedText(data.note, '复盘笔记', 1000, true) }
}
export function getMatchRecords(): PersonalMatch[] {
  const raw = readLocal(KEY)
  return (Array.isArray(raw) ? raw : []).filter(r => {
    if (!r || typeof r.id !== 'string') return false
    try { validate(r); return true } catch { return false }
  }).sort((a, b) => b.date.localeCompare(a.date) || b.updatedAt - a.updatedAt)
}
export function saveMatchRecord(data: PersonalMatchInput, id?: string): PersonalMatch {
  requireLocalLogin()
  const payload = validate(data), list = getMatchRecords()
  if (id && !list.some(r => r.id === id)) throw new Error('比赛记录已不存在')
  const record: PersonalMatch = { ...payload, id: id || localId('personal'), updatedAt: Date.now() }
  saveLocal(KEY, [record, ...list.filter(r => r.id !== id)])
  return record
}
export function deleteMatchRecord(id: string): void {
  requireLocalLogin()
  saveLocal(KEY, getMatchRecords().filter(r => r.id !== id))
}
export function matchSummary(records: PersonalMatch[]) {
  const wins = records.filter(r => r.result === 'win').length
  const losses = records.filter(r => r.result === 'loss').length
  return { wins, losses, unfinished: records.filter(r => r.result === 'unfinished').length,
    winRate: wins + losses ? Math.round(wins / (wins + losses) * 100) : null }
}
