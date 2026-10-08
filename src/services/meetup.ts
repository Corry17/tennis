import { USE_MOCK } from '../config'
import { getProfile, isLoggedIn } from '../utils/storage'
import { boundedText, localId, readLocal, requireLocalLogin, saveLocal } from './localData'
import { localDate } from './reminders'

export interface MeetupMember { userId: string; nickname: string; status: 'pending' | 'confirmed' | 'rejected' | 'withdrawn' }
export interface MeetupMessage { id: string; author: string; content: string; time: number; system: boolean }
export interface CreateMeetupInput { sport: string; city: string; court: string; date: string; startTime: string; endTime: string; type: string; level: string; slots: number; desc: string; fee: string }

export interface Meetup {
  id: string
  author: string
  avatar: string
  sport: string
  court: string
  time: string
  type: string // 单打/双打/训练
  level: string
  slots: number // 总名额
  signed: number // 已报名
  desc: string
  status: 'open' | 'closed' | 'cancelled'
  joined: boolean
  createdAt: string
  city?: string
  organizerId?: string
  startsAt?: number
  endsAt?: number
  fee?: string
  members?: MeetupMember[]
  messages?: MeetupMessage[]
  baseSigned?: number
  mine?: boolean
  application?: 'none' | 'pending' | 'confirmed' | 'rejected'
  demo?: boolean
}

const SEED_MEETUPS: Meetup[] = [
  { id: 'm1', author: '林小球', avatar: '林', sport: '网球', court: '南山网球场 1 号', time: '09-12 周六 15:00-17:00', type: '单打', level: 'NTRP 3.0-4.0', slots: 2, signed: 1, desc: '周末单打，水平相近的来', status: 'open', joined: false, createdAt: '2 小时前' },
  { id: 'm2', author: 'Ace 王', avatar: 'A', sport: '网球', court: '福田体育公园', time: '09-13 周日 09:00-11:00', type: '双打', level: 'NTRP 2.5-3.5', slots: 4, signed: 2, desc: '双打缺两人，男女不限', status: 'open', joined: false, createdAt: '昨天' },
  { id: 'm3', author: '跑动永动机', avatar: '跑', sport: '羽毛球', court: '宝安体育馆', time: '09-12 周六 19:00-21:00', type: '双打', level: '中级', slots: 4, signed: 3, desc: '固定局，缺一位', status: 'open', joined: false, createdAt: '3 小时前' },
  { id: 'm4', author: '新手小王', avatar: '新', sport: '网球', court: '大沙河公园网球场', time: '09-14 周一 18:00-19:30', type: '训练', level: '新手友好', slots: 6, signed: 2, desc: '新手训练局，有教练带练', status: 'open', joined: false, createdAt: '1 天前' },
  { id: 'm5', author: '队长老陈', avatar: '队', sport: '足球', court: '深圳湾足球场', time: '09-13 周日 16:00-18:00', type: '全场', level: '业余', slots: 14, signed: 10, desc: '每周固定场，缺 4 人', status: 'open', joined: false, createdAt: '昨天' },
  { id: 'm6', author: '热心老张', avatar: '热', sport: '网球', court: '华侨城网球场', time: '09-16 周三 20:00-22:00', type: '单打', level: 'NTRP 4.0+', slots: 2, signed: 2, desc: '高水平单打，还有一位名额', status: 'open', joined: false, createdAt: '2 天前' },
]

const SPORT_FILTERS = ['全部', '网球', '足球', '篮球', '羽毛球', '乒乓球']

const KEY = 'tennis_meetups'

function seedMeetups(): Meetup[] {
  const now = new Date()
  const seed = SEED_MEETUPS.map((m, i) => {
    const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i + 1, 18)
    return { ...m, city: '深圳', organizerId: `demo_host_${i}`, startsAt: date.getTime(), endsAt: date.getTime() + 7200000, time: `${localDate(date)} 18:00–20:00`, demo: true }
  })
  return [...seed, { ...seed[0], id: 'demo_hosted', author: '我（演示）', organizerId: 'self', court: '演示球場', signed: 1, slots: 4, members: [{ userId: 'demo_guest', nickname: '演示球友', status: 'pending' }] }]
}

function readMeetups(): Meetup[] {
  if (!USE_MOCK) return []
  const raw = readLocal(KEY)
  const rows = raw === undefined || raw === '' ? seedMeetups() : Array.isArray(raw) ? raw : []
  const oldJoined = readLocal('tennis_meetup_joined')
  const joined = Array.isArray(oldJoined) ? oldJoined : []
  const list = rows.filter(m => m && typeof m.id === 'string' && typeof m.court === 'string' && typeof m.sport === 'string').map(m => {
    const legacy = !Array.isArray(m.members)
    const organizerId = m.organizerId || (m.id.startsWith('mu_') && m.author === '我' ? 'self' : `legacy_${m.id}`)
    const members: MeetupMember[] = legacy
      ? (joined.includes(m.id) && organizerId !== 'self' ? [{ userId: 'self', nickname: '我', status: 'confirmed' }] : [])
      : m.members.filter(v => v && typeof v.userId === 'string' && typeof v.nickname === 'string' && ['pending', 'confirmed', 'rejected', 'withdrawn'].includes(v.status))
    return { ...m, organizerId, members, baseSigned: Number.isFinite(m.baseSigned) ? m.baseSigned : legacy ? Math.max(1, Number(m.signed) || 1) : 1,
      slots: Number.isInteger(m.slots) && m.slots >= 2 ? m.slots : 4,
      messages: Array.isArray(m.messages) ? m.messages.filter(v => v && typeof v.content === 'string' && typeof v.author === 'string') : [],
      city: typeof m.city === 'string' ? m.city : '深圳', avatar: typeof m.avatar === 'string' ? m.avatar : '球',
      startsAt: Number.isFinite(m.startsAt) ? m.startsAt : 0, endsAt: Number.isFinite(m.endsAt) ? m.endsAt : 0 }
  })
  if (raw === undefined || raw === '') saveLocal(KEY, list)
  return list
}

function decorate(m: Meetup): Meetup {
  const signed = (m.baseSigned || 1) + (m.members || []).filter(v => v.status === 'confirmed').length
  const own = isLoggedIn() ? m.members?.find(v => v.userId === 'self') : undefined
  const application = own?.status === 'withdrawn' ? 'none' : own?.status || 'none'
  const mine = isLoggedIn() && m.organizerId === 'self'
  return { ...m, signed, mine, application, joined: mine || application === 'confirmed',
    status: m.status === 'cancelled' ? 'cancelled' : signed >= m.slots || (m.startsAt || 0) <= Date.now() ? 'closed' : 'open' }
}

/** 本机演示名单；线上模式不伪装成远程服务。 */
export function getMeetups(sportFilter: string, city?: string): Meetup[] {
  return readMeetups().filter(m => (!city || m.city === city) && (!sportFilter || sportFilter === '全部' || m.sport === sportFilter)).map(decorate)
}

function mutation(id: string, fn: (target: Meetup) => void): void {
  requireLocalLogin()
  if (!USE_MOCK) throw new Error('约球线上服务尚未接入')
  const list = readMeetups()
  const target = list.find(m => m.id === id)
  if (!target) throw new Error('约球不存在')
  fn(target)
  saveLocal(KEY, list)
}
function organizerOnly(m: Meetup): void {
  if (m.organizerId !== 'self') throw new Error('只有发起人可以操作')
}
function accepting(m: Meetup): void {
  if (m.status === 'cancelled') throw new Error('约球已取消')
  if ((m.startsAt || 0) <= Date.now()) throw new Error('约球已开始或结束，不能报名')
  if (decorate(m).signed >= m.slots) throw new Error('约球已满员')
}
function systemMessage(m: Meetup, content: string): void {
  m.messages = [...(m.messages || []).slice(-199), { id: localId('message'), author: '系统', content, time: Date.now(), system: true }]
}

/** 发布时用结构化日期校验，人数含发起人本人。 */
export function createMeetup(data: CreateMeetupInput): Meetup {
  requireLocalLogin()
  if (!USE_MOCK) throw new Error('约球线上服务尚未接入')
  if (!Number.isInteger(data.slots) || data.slots < 2 || data.slots > 100) throw new Error('人数需为2～100的整数（含本人）')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.date)) throw new Error('日期格式不正确')
  const [y, month, day] = data.date.split('-').map(Number)
  if (localDate(new Date(y, month - 1, day)) !== data.date) throw new Error('日期不存在')
  const stamp = (time: string) => {
    if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new Error('时间格式不正确')
    const [h, m] = time.split(':').map(Number)
    return new Date(y, month - 1, day, h, m).getTime()
  }
  const startsAt = stamp(data.startTime), endsAt = stamp(data.endTime)
  if (startsAt <= Date.now() || endsAt <= startsAt) throw new Error('请选择未来且结束晚于开始的时间')
  if (!SPORT_FILTERS.slice(1).includes(data.sport)) throw new Error('请选择运动项目')
  const author = getProfile()?.nickname || '我'
  const meetup: Meetup = {
    id: localId('mu'), author, avatar: author[0], organizerId: 'self', sport: data.sport,
    city: boundedText(data.city, '城市', 30), court: boundedText(data.court, '球场', 60),
    time: `${data.date} ${data.startTime}–${data.endTime}`, startsAt, endsAt,
    type: boundedText(data.type, '类型', 20), level: boundedText(data.level, '水平', 30, true) || '不限水平',
    slots: data.slots, signed: 1, baseSigned: 1, desc: boundedText(data.desc, '备注', 200, true), fee: boundedText(data.fee, '费用说明', 60, true),
    status: 'open', joined: true, mine: true, createdAt: new Date().toLocaleString(), members: [], messages: []
  }
  saveLocal(KEY, [meetup, ...readMeetups()])
  return decorate(meetup)
}

/** 再次点击撤回申请/退出；报名进入 pending，必须人工确认。 */
export function toggleMeetupJoin(id: string): boolean {
  let submitted = false
  mutation(id, m => {
    if (m.organizerId === 'self') throw new Error('发起人不能退出自己的约球，请取消整场约球')
    if (m.status === 'cancelled') throw new Error('约球已取消')
    if ((m.startsAt || 0) <= Date.now()) throw new Error('约球已开始或结束')
    const own = m.members!.find(v => v.userId === 'self')
    if (own && ['pending', 'confirmed'].includes(own.status)) {
      const wasPending = own.status === 'pending'
      own.status = 'withdrawn'
      systemMessage(m, `${own.nickname}${wasPending ? '撤回了申请' : '取消了报名'}`)
      return
    }
    accepting(m)
    const nickname = getProfile()?.nickname || '我'
    m.members = [...m.members!.filter(v => v.userId !== 'self'), { userId: 'self', nickname, status: 'pending' }]
    systemMessage(m, `${nickname}提交了报名申请`)
    submitted = true
  })
  return submitted
}

export function reviewMeetupApplication(id: string, userId: string, approve: boolean): void {
  mutation(id, m => {
    organizerOnly(m)
    const member = m.members!.find(v => v.userId === userId)
    if (!member) throw new Error('报名申请不存在')
    if (member.status === (approve ? 'confirmed' : 'rejected')) return
    if (member.status !== 'pending') throw new Error('申请状态已变化，请刷新')
    if (m.status === 'cancelled' || (m.startsAt || 0) <= Date.now()) throw new Error('约球已取消或开始')
    if (approve) accepting(m)
    member.status = approve ? 'confirmed' : 'rejected'
    systemMessage(m, `${member.nickname}的报名${approve ? '已确认' : '未通过'}`)
  })
}

export function cancelMeetup(id: string): boolean {
  mutation(id, m => {
    organizerOnly(m)
    if (m.status === 'cancelled') return
    m.status = 'cancelled'
    systemMessage(m, '发起人已取消约球，请勿按原计划到场')
  })
  return true
}

/** 本机演示留言，不声称提供云端实时群聊。 */
export function sendMeetupMessage(id: string, content: string): void {
  mutation(id, m => {
    if (!decorate(m).joined) throw new Error('确认参加后才可以留言')
    if (m.status === 'cancelled') throw new Error('约球已取消，留言只读')
    m.messages = [...m.messages!.slice(-199), { id: localId('message'), author: getProfile()?.nickname || '我', content: boundedText(content, '留言内容', 500), time: Date.now(), system: false }]
  })
}

export function getMeetupFilters(): string[] {
  return SPORT_FILTERS
}