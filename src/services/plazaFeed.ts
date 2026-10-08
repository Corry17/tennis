/**
 * 广场各 tab 的内容数据（头条 / 圈子 / 小队 / 赛事）。
 * 原型阶段为按运动项目生成的演示数据；
 * 接后端后替换为 GET /plaza/headlines|circles|squads|matches?sport=&city=
 */

import Taro from '@tarojs/taro'

export interface Banner {
  id: string
  title: string
  /** 占位配色渐变（无图片资源时用渐变+emoji 呈现） */
  gradient: string
  emoji: string
}

export interface Reaction {
  emoji: string
  count: number
}

export interface Headline {
  id: string
  title: string
  /** 来源/栏目 */
  source: string
  /** 正文摘要 */
  summary: string
  /** 站内正文（mock 全文，不跳外链） */
  fullText: string
  comments: number
  tag?: string
  top?: boolean
  hot?: number
  gradient: string
  emoji: string
  reactions?: Reaction[]
}

export interface ScoreCard {
  id: string
  league: string
  status: string
  /** 是否有集锦 */
  highlight?: boolean
  rows: { name: string; icon: string; score: number }[]
}

export interface Circle {
  id: string
  name: string
  emoji: string
  desc: string
  /** 详细介绍 */
  detail: string
  members: number
  todayPosts: number
  joined: boolean
  /** 圈内动态（mock） */
  posts: { author: string; content: string; time: string }[]
}

export interface Squad {
  id: string
  /** 小队编号（展示用，可搜索）如 GT-1024 */
  code: string
  name: string
  emoji: string
  district: string
  members: number
  /** 水平区间 */
  level: string
  recruiting: boolean
  /** 简介 */
  detail: string
  /** 创建者 */
  founder: string
  /** 管理员昵称列表 */
  admins: string[]
  /** 可见性：public 广场可见，private 仅凭邀请码加入 */
  visibility: 'public' | 'private'
  /** 邀请码（分享用） */
  inviteCode: string
  /** 是否已申请加入（mock） */
  applied: boolean
  /** 是否我创建的小队 */
  mine?: boolean
  /** 是否我管理的（管理员但非创建者） */
  managed?: boolean
  /** 是否已入队（申请通过） */
  member?: boolean
  /** 小队活动列表 */
  activities: SquadActivity[]
  /** 队内挑战（联动成长打卡） */
  challenges: SquadChallenge[]
  /** 比赛记录（联动战绩统计） */
  matches: SquadMatch[]
  /** 队内约球场次（队内独有，不跳约球广场） */
  meetups: SquadMeetup[]
  /** 队内接龙（队内独有） */
  rollCalls: SquadRollCall[]
}

export interface SquadMeetup {
  id: string
  title: string
  venue: string
  time: string
  slots: number
  joined: boolean
}

export interface SquadRollCall {
  id: string
  title: string
  options: string[]
  /** 各选项参与人数 */
  counts: Record<string, number>
  /** 我的选择 */
  myChoice: string
}

export interface SquadChallenge {
  id: string
  title: string
  target: number
  unit: string
  deadline: string
  creator: string
  /** 我是否已加入 */
  joined: boolean
  /** 我的打卡进度 */
  myProgress: number
}

export interface SquadMatch {
  id: string
  opponent: string
  score: string
  result: 'win' | 'loss' | 'draw'
  date: string
}

export interface SquadActivity {
  id: string
  title: string
  /** 如：每周二 19:00 / 08-15 周六 */
  schedule: string
  desc: string
  /** 是否已报名参加 */
  joined: boolean
}

export interface MatchEvent {
  id: string
  name: string
  date: string
  venue: string
  status: '报名中' | '进行中' | '已结束'
  format: string
  signed: number
  total: number
  /** 主办方 */
  organizer: string
  /** 报名说明 */
  desc: string
  /** 是否已报名（mock） */
  joined: boolean
  /** 已报名用户（mock） */
  participants: { name: string; level: string }[]
  /** 发起者（我创建的赛事标记） */
  creator?: string
  /** 我创建的赛事审核状态 */
  auditStatus?: '审核中' | '已通过' | '已拒绝'
  /** 我的报名状态：none/pending/approved/rejected */
  myApplication?: 'none' | 'pending' | 'approved' | 'rejected'
  /** 报名需提交的资料项 */
  materials?: string[]
}

export interface SquadRecord {
  id: string
  /** applied / joined / rejected / exited / invited */
  type: string
  squadName: string
  squadCode: string
  time: string
  read: boolean
}

const KEY_RECORDS = 'tennis_squad_records'

function readRecords(): SquadRecord[] {
  return Taro.getStorageSync(KEY_RECORDS) || []
}

function saveRecords(list: SquadRecord[]) {
  Taro.setStorageSync(KEY_RECORDS, list)
}

/** 添加一条小队动态记录 */
export function addSquadRecord(record: Omit<SquadRecord, 'id' | 'time' | 'read'>) {
  const records = readRecords()
  records.unshift({ ...record, id: `sr_${Date.now()}`, time: '刚刚', read: false })
  saveRecords(records)
}

/** 获取全部记录 */
export function getSquadRecords(): SquadRecord[] {
  return readRecords()
}

/** 标记为已读 */
export function markRecordsRead() {
  const records = readRecords()
  records.forEach(r => (r.read = true))
  saveRecords(records)
}

/** 未读记录数 */
export function getUnreadRecordCount(): number {
  return readRecords().filter(r => !r.read).length
}

/** 各运动项目的内容素材 */
const SPORT_MATERIAL: Record<
  string,
  { stars: string[]; teams: string[]; events: string[]; skills: string[] }
> = {
  tennis: {
    stars: ['阿尔卡拉斯', '辛纳', '德约科维奇', '斯瓦泰克'],
    teams: ['南山网球俱乐部', '海岸线网球队', '福田拍友会'],
    events: ['城市业余公开赛', '周末双打积分赛', '新秀挑战赛'],
    skills: ['正手上旋', '反手切削', '发球上网', '底线对拉']
  },
  football: {
    stars: ['姆巴佩', '哈兰德', '维尼修斯', '贝林厄姆'],
    teams: ['南山联', '深南竞技', '滨海足球队'],
    events: ['城市业余联赛', '周末五人制杯赛', '企业友谊赛'],
    skills: ['边路突破', '定位球', '高位逼抢', '肋部渗透']
  },
  basketball: {
    stars: ['詹姆斯', '库里', '约基奇', '文班亚马'],
    teams: ['南山篮球队', '海岸线飞人', '福田夜鹰'],
    events: ['城市业余联赛', '周末半场3V3', '野球王挑战赛'],
    skills: ['三分远投', '突破上篮', '挡拆配合', '篮板卡位']
  },
  badminton: {
    stars: ['安赛龙', '石宇奇', '安洗莹', '陈雨菲'],
    teams: ['羽林高手队', '南山羽协', '晨曦羽球队'],
    events: ['城市羽毛球公开赛', '周末双打排位赛', '企业羽球联谊'],
    skills: ['正手杀球', '网前搓球', '后场高远球', '双打轮转']
  },
  pingpong: {
    stars: ['樊振东', '王楚钦', '孙颖莎', '张本智和'],
    teams: ['乒动力俱乐部', '南山乒协', '旋风乒乓队'],
    events: ['城市乒乓球积分赛', '周末团体赛', 'office 乒乓挑战赛'],
    skills: ['正手弧圈', '反手拧拉', '发球抢攻', '搓摆控制']
  }
}

const GRADIENTS = [
  'linear-gradient(135deg, #1b5e20 0%, #43a047 100%)',
  'linear-gradient(135deg, #0d47a1 0%, #42a5f5 100%)',
  'linear-gradient(135deg, #4a148c 0%, #7e57c2 100%)',
  'linear-gradient(135deg, #bf360c 0%, #ff8a65 100%)',
  'linear-gradient(135deg, #004d40 0%, #26a69a 100%)'
]

function material(sportKey: string) {
  return SPORT_MATERIAL[sportKey] || SPORT_MATERIAL.tennis
}

export function getBanners(sportKey: string, sportName: string, emoji: string): Banner[] {
  const m = material(sportKey)
  return [
    { id: 'b1', title: `官方：${m.stars[0]} 确认出战本季${m.events[0]}`, gradient: GRADIENTS[0], emoji },
    { id: 'b2', title: `${m.events[1]}报名开启，本周末${sportName}场地已排满`, gradient: GRADIENTS[1], emoji: '🔥' },
    { id: 'b3', title: `教学：三步练好${m.skills[0]}，业余选手最容易忽略的细节`, gradient: GRADIENTS[2], emoji: '🎯' }
  ]
}

export function getScoreCards(sportKey: string): ScoreCard[] {
  const m = material(sportKey)
  return [
    {
      id: 's1',
      league: `决战星期四 ${m.events[0]}`,
      status: '已结束',
      rows: [
        { name: m.teams[0], icon: '🟢', score: 3 },
        { name: m.teams[1], icon: '🔵', score: 5 }
      ]
    },
    {
      id: 's2',
      league: '友谊赛',
      status: '',
      highlight: true,
      rows: [
        { name: m.teams[2], icon: '🟠', score: 2 },
        { name: m.teams[0], icon: '🟢', score: 2 }
      ]
    }
  ]
}

export function getHeadlines(sportKey: string, sportName: string, emoji: string): Headline[] {
  const m = material(sportKey)
  return [
    {
      id: 'h1',
      title: `官方：${m.stars[0]} 签约至 2031 年，将继续代表 ${m.teams[0]} 出战`,
      source: '官方公告',
      summary: `${m.teams[0]}官方今日宣布与 ${m.stars[0]} 完成续约，新合同至 2031 年。俱乐部表示这是球队未来规划的重要一步，双方都对继续合作充满信心。`,
      fullText: `${m.teams[0]}官方今日宣布与 ${m.stars[0]} 完成续约，新合同至 2031 年 6 月 30 日。

俱乐部在官方公告中表示：${m.stars[0]} 是球队过去几个赛季最稳定的核心之一，这份长约是球队未来规划的重要一步。据悉新合同的薪资结构与出场奖励挂钩，双方都对继续合作充满信心。

${m.stars[0]} 在签约后表示："这里就是我的家，球迷的支持让我每一天都充满动力。" 新赛季他将身披熟悉的战袍，带领球队向更高目标发起冲击。`,
      comments: 941,
      tag: '转会',
      top: true,
      gradient: GRADIENTS[0],
      emoji,
      reactions: [
        { emoji: '👍', count: 325 },
        { emoji: '😮', count: 183 },
        { emoji: '🔥', count: 127 }
      ]
    },
    {
      id: 'h2',
      title: `${m.events[0]}第 21 轮裁判安排公布，本轮共设 4 个赛区`,
      source: '赛事公告',
      summary: '联赛组委会公布了第 21 轮全部场次的裁判安排，本轮共设 4 个赛区同时开赛，多场焦点战的执法名单值得关注。',
      fullText: `联赛组委会今日公布了第 21 轮全部场次的裁判安排，本轮共设 4 个赛区同时开赛。

4 个赛区分别位于市体育中心、南山体育公园、福田市民中心和宝安体育馆，各赛区执法团队均为国家级裁判带队。本轮焦点战 ${m.teams[0]} 对阵 ${m.teams[1]} 的执法名单尤其受到关注。

组委会提醒各参赛球队提前 30 分钟到场检录，并确认球员名单与装备符合规定。赛事直播与即时比分将在官方渠道同步更新。`,
      comments: 111,
      top: true,
      gradient: GRADIENTS[1],
      emoji: '📋'
    },
    {
      id: 'h3',
      title: `${m.stars[1]} 自由转会加盟 ${m.teams[1]}，签约至 2028 年 6 月`,
      source: '转会消息',
      summary: '据俱乐部官方消息，自由球员 ' + m.stars[1] + ' 正式加盟 ' + m.teams[1] + '，合同期至 2028 年 6 月。这是今夏转会市场最重磅的操作之一。',
      fullText: `据俱乐部官方消息，自由球员 ${m.stars[1]} 正式加盟 ${m.teams[1]}，双方签约至 2028 年 6 月，这是今夏转会市场最重磅的操作之一。

${m.stars[1]} 的加盟将极大补强球队的进攻线。技术团队认为他的移动能力和比赛阅读能力与球队现有体系高度契合，预计将直接进入首发阵容。

据悉这笔签约经历了长达两个月的谈判，最终在薪资结构上达成一致。${m.stars[1]} 将于本周完成体检并正式亮相。`,
      comments: 316,
      tag: '转会',
      top: true,
      gradient: GRADIENTS[3],
      emoji: '🤝'
    },
    {
      id: 'h4',
      title: `${m.teams[0]} 15-0 横扫对手，${m.stars[2]} 全场高光，${m.skills[1]}成为制胜武器`,
      source: '战报',
      summary: `${m.teams[0]} 在昨晚的比赛中 15-0 大胜对手。${m.stars[2]} 贡献多粒关键得分，${m.skills[1]}的稳定输出成为取胜关键。`,
      fullText: `${m.teams[0]} 在昨晚的比赛中以 15-0 大胜对手，继续领跑积分榜。

${m.stars[2]} 全场贡献多粒关键得分，其中 ${m.skills[1]} 的成功率高达 90%，成为比赛的决定性因素。主教练在赛后表示："球队的执行力非常出色，我们准备好了迎接下一场硬仗。"

对手主教练则坦言球队在防守端问题集中，接下来一周将重点调整阵型与轮转节奏。`,
      comments: 208,
      hot: 1295,
      gradient: GRADIENTS[4],
      emoji: '⚡',
      reactions: [
        { emoji: '😂', count: 334 },
        { emoji: '👏', count: 176 },
        { emoji: '💪', count: 131 }
      ]
    },
    {
      id: 'h5',
      title: `深度：业余${sportName}如何练好${m.skills[2]}？三位教练给出同一个答案`,
      source: '技术分析',
      summary: `我们采访了三位资深教练，关于业余选手如何练好${m.skills[2]}，他们给出的核心答案惊人的一致：先慢后快，先准后狠。文中附完整训练计划。`,
      fullText: `我们采访了三位资深教练，关于业余选手如何练好${m.skills[2]}，他们给出的核心答案惊人的一致：先慢后快，先准后狠。

三位教练都强调，业余选手最容易犯的错误是一上来就追求速度与力量，导致动作变形。正确的路径是先以 60% 的强度把动作做完整，再逐步加速；先保证落点准确，再追求发力。

以下是一份 6 周训练计划：第 1-2 周固定动作框架，第 3-4 周加入移动中击球，第 5-6 周进入实战对抗。每周 3 次，每次 60-90 分钟。`,
      comments: 87,
      tag: '教学',
      gradient: GRADIENTS[2],
      emoji: '🎓'
    },
    {
      id: 'h6',
      title: `${m.stars[3]} 分享日常训练计划：每天 90 分钟，重点打磨${m.skills[3]}`,
      source: '训练日志',
      summary: `${m.stars[3]} 在个人社交平台分享了近期训练计划：每天 90 分钟，其中 30 分钟专项打磨${m.skills[3]}，30 分钟体能，30 分钟实战对抗。`,
      fullText: `${m.stars[3]} 在个人社交平台分享了近期训练计划：每天 90 分钟，其中 30 分钟专项打磨${m.skills[3]}，30 分钟体能，30 分钟实战对抗。

训练日志显示，${m.stars[3]} 每天 6:30 开始第一堂训练课，上午以技术细节为主，下午转入体能恢复。${m.skills[3]} 被列为赛季备战期的重点打磨项目。

体能教练透露，团队正在为其定制更高效的恢复方案，包括低温理疗与营养干预，以支撑整个赛季的高强度赛程。`,
      comments: 64,
      gradient: GRADIENTS[1],
      emoji: '📈'
    }
  ]
}

/* ================= 圈子 / 小队 / 赛事：状态持久化 ================= */

const KEY_FEED_STATE = 'tennis_plaza_feed_state'

interface FeedState {
  /** 已加入的圈子 id */
  joinedCircles: string[]
  /** 已申请的小队 id */
  appliedSquads: string[]
  /** 已入队的小队 id（申请通过） */
  memberSquads: string[]
  /** 作为管理员的 squad id */
  managedSquads: string[]
  /** 已报名赛事 id */
  joinedEvents: string[]
  /** 我创建的小队 */
  mySquads: Squad[]
  /** 我创建的赛事 */
  myEvents: MatchEvent[]
  /** 小队圆形头像排序（id 数组） */
  squadOrder: string[]
}

function readState(): FeedState {
  const defaults: FeedState = {
    joinedCircles: [],
    appliedSquads: [],
    memberSquads: [],
    managedSquads: [],
    joinedEvents: [],
    mySquads: [],
    myEvents: [],
    squadOrder: []
  }
  const cached = Taro.getStorageSync(KEY_FEED_STATE)
  if (!cached || typeof cached !== 'object') return defaults

  // 兼容旧版本缓存：字段缺失时兜底，避免 undefined.includes 崩溃
  return {
    joinedCircles: Array.isArray(cached.joinedCircles) ? cached.joinedCircles : [],
    appliedSquads: Array.isArray(cached.appliedSquads) ? cached.appliedSquads : [],
    memberSquads: Array.isArray(cached.memberSquads) ? cached.memberSquads : [],
    managedSquads: Array.isArray(cached.managedSquads) ? cached.managedSquads : [],
    joinedEvents: Array.isArray(cached.joinedEvents) ? cached.joinedEvents : [],
    mySquads: Array.isArray(cached.mySquads) ? cached.mySquads : [],
    myEvents: Array.isArray(cached.myEvents) ? cached.myEvents : [],
    squadOrder: Array.isArray(cached.squadOrder) ? cached.squadOrder : []
  }
}

function saveState(state: FeedState) {
  Taro.setStorageSync(KEY_FEED_STATE, state)
}

export function toggleCircleJoin(id: string): boolean {
  const state = readState()
  const idx = state.joinedCircles.indexOf(id)
  if (idx >= 0) {
    state.joinedCircles.splice(idx, 1)
    saveState(state)
    return false
  }
  state.joinedCircles.push(id)
  saveState(state)
  return true
}

export function applySquad(id: string, squadName = '', squadCode = ''): boolean {
  const state = readState()
  // 已入队：再点 = 退出
  if (state.memberSquads.includes(id)) {
    state.memberSquads = state.memberSquads.filter(x => x !== id)
    state.appliedSquads = state.appliedSquads.filter(x => x !== id)
    saveState(state)
    addSquadRecord({ type: 'exited', squadName, squadCode })
    return false
  }
  // 已申请（待确认）：再点 = 取消申请
  if (state.appliedSquads.includes(id)) {
    state.appliedSquads = state.appliedSquads.filter(x => x !== id)
    saveState(state)
    addSquadRecord({ type: 'cancelled', squadName, squadCode })
    return false
  }
  // 新申请：applied=true（待队长确认），3 秒后模拟确认入队
  state.appliedSquads.push(id)
  saveState(state)
  addSquadRecord({ type: 'applied', squadName, squadCode })
  setTimeout(() => {
    const latest = readState()
    if (latest.appliedSquads.includes(id)) {
      latest.memberSquads.push(id)
      saveState(latest)
      addSquadRecord({ type: 'joined', squadName, squadCode })
    }
  }, 3000)
  return true
}

export function toggleEventJoin(id: string): boolean {
  const state = readState()
  const idx = state.joinedEvents.indexOf(id)
  if (idx >= 0) {
    state.joinedEvents.splice(idx, 1)
    saveState(state)
    return false
  }
  state.joinedEvents.push(id)
  saveState(state)
  return true
}

/** 创建赛事（mock：存本地，3 秒后模拟审核通过） */
export function createEvent(data: {
  name: string
  date: string
  venue: string
  total: number
  materials: string[]
}): boolean {
  const state = readState()
  const event: MatchEvent = {
    id: `ev_${Date.now()}`,
    name: data.name,
    date: data.date,
    venue: data.venue,
    status: '报名中',
    format: '单打 / 双打',
    signed: 0,
    total: data.total,
    organizer: '我',
    desc: '由我发起的赛事，报名需要提交资料审核。',
    joined: false,
    participants: [],
    creator: '我',
    auditStatus: '审核中',
    myApplication: 'none',
    materials: data.materials.length ? data.materials : ['姓名', '联系方式']
  }
  state.myEvents.unshift(event)
  saveState(state)
  // 模拟后台审核：3 秒后通过
  setTimeout(() => {
    const latest = readState()
    const target = latest.myEvents.find(item => item.id === event.id)
    if (target) {
      target.auditStatus = '已通过'
      saveState(latest)
    }
  }, 3000)
  return true
}

/** 提交赛事报名申请（携带发起者要求的资料） */
export function submitEventApplication(eventId: string, materials: Record<string, string>): boolean {
  const key = `tennis_event_app_${eventId}`
  Taro.setStorageSync(key, { status: 'pending', materials })
  // 模拟发起者审核：3 秒后通过
  setTimeout(() => {
    const current = Taro.getStorageSync(key) || {}
    if (current.status === 'pending') {
      Taro.setStorageSync(key, { ...current, status: 'approved' })
    }
  }, 3000)
  return true
}

/** 读取我的赛事报名状态 */
export function getEventApplication(
  eventId: string
): { status: string; materials: Record<string, string> } | null {
  const key = `tennis_event_app_${eventId}`
  return Taro.getStorageSync(key) || null
}

/** 创建小队（mock：存本地并出现在列表顶部） */
export function createSquad(
  name: string,
  sportName: string,
  city: string,
  options: {
    emoji?: string
    visibility?: 'public' | 'private'
    level?: string
    detail?: string
  } = {}
): Squad {
  const state = readState()
  const squad: Squad = {
    id: `sq_${Date.now()}`,
    code: `GT-${1000 + state.mySquads.length * 7 + Math.floor(Math.random() * 90)}`,
    name,
    emoji: options.emoji || '🆕',
    district: `${city} · 待定区`,
    members: 1,
    level: options.level || '不限水平',
    recruiting: true,
    detail: options.detail || '我创建的小队，欢迎加入。',
    founder: '我',
    admins: ['我'],
    visibility: options.visibility || 'public',
    inviteCode: `INV${Date.now().toString(36).toUpperCase().slice(-6)}`,
    applied: false,
    mine: true,
    activities: [],
    challenges: [],
    matches: [],
    meetups: [],
    rollCalls: []
  }
  state.mySquads.unshift(squad)
  saveState(state)
  addSquadRecord({ type: 'joined', squadName: squad.name, squadCode: squad.code })
  void sportName
  return squad
}

/** 创建活动（仅我的小队） */
export function addSquadActivity(
  id: string,
  activity: { title: string; schedule: string; desc: string }
): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  squad.activities.unshift({
    id: `act_${Date.now()}`,
    title: activity.title,
    schedule: activity.schedule,
    desc: activity.desc,
    joined: false
  })
  saveState(state)
  return true
}

/** 删除活动（仅我的小队） */
export function removeSquadActivity(squadId: string, activityId: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (!squad) return false
  squad.activities = squad.activities.filter(item => item.id !== activityId)
  saveState(state)
  return true
}

/** 报名 / 取消报名活动 */
export function toggleActivityJoin(squadId: string, activityId: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (squad) {
    const activity = squad.activities.find(item => item.id === activityId)
    if (activity) {
      activity.joined = !activity.joined
      saveState(state)
      return activity.joined
    }
    return false
  }
  // seed 小队（非我创建）：活动报名状态单独存
  const key = `tennis_squad_activity_join_${squadId}`
  const joined = Taro.getStorageSync(key) || []
  const next = joined.includes(activityId)
    ? joined.filter((x: string) => x !== activityId)
    : [...joined, activityId]
  Taro.setStorageSync(key, next)
  return !joined.includes(activityId)
}

/** 发布队内挑战（仅我的小队=队长） */
export function addSquadChallenge(
  id: string,
  data: { title: string; target: number; unit: string; deadline: string }
): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  squad.challenges.unshift({
    id: `ch_${Date.now()}`,
    title: data.title,
    target: data.target,
    unit: data.unit,
    deadline: data.deadline || '本周日',
    creator: '我',
    joined: true,
    myProgress: 0
  })
  saveState(state)
  return true
}

/** 加入挑战 */
export function joinSquadChallenge(squadId: string, challengeId: string): boolean {
  const key = `tennis_challenge_join_${squadId}_${challengeId}`
  Taro.setStorageSync(key, true)
  return true
}

/**
 * 挑战打卡 +1：同时写入成长记录打卡（联动）
 */
export function checkInChallenge(squadId: string, challengeId: string): boolean {
  // 1. 我的小队挑战进度
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (squad) {
    const challenge = squad.challenges.find(item => item.id === challengeId)
    if (challenge) {
      challenge.myProgress += 1
      saveState(state)
    }
  } else {
    // seed 小队的挑战进度单独存
    const progressKey = `tennis_challenge_progress_${squadId}_${challengeId}`
    Taro.setStorageSync(progressKey, (Taro.getStorageSync(progressKey) || 0) + 1)
  }
  // 2. 联动成长记录：写入当天打卡（不重复）
  const checkins = Taro.getStorageSync('tennis_check_ins') || []
  const today = new Date()
  const m = String(today.getMonth() + 1).padStart(2, '0')
  const d = String(today.getDate()).padStart(2, '0')
  const key = `${today.getFullYear()}-${m}-${d}`
  if (!checkins.some((item: { date: string }) => item.date === key)) {
    Taro.setStorageSync('tennis_check_ins', [
      ...checkins,
      { date: key, minutes: 0, kind: '训练', feeling: 3, note: '队内挑战打卡' }
    ])
  }
  return true
}

/** 读取我的挑战进度（seed 小队） */
export function getChallengeProgress(squadId: string, challengeId: string): number {
  const progressKey = `tennis_challenge_progress_${squadId}_${challengeId}`
  return Taro.getStorageSync(progressKey) || 0
}

/** 录入比赛记录（仅我的小队） */
export function addMatchRecord(
  id: string,
  data: { opponent: string; score: string; result: 'win' | 'loss' | 'draw'; date: string }
): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  squad.matches.unshift({
    id: `mt_${Date.now()}`,
    opponent: data.opponent,
    score: data.score,
    result: data.result,
    date: data.date || '今天'
  })
  saveState(state)
  return true
}

/** 删除比赛记录（仅我的小队） */
export function removeMatchRecord(squadId: string, matchId: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (!squad) return false
  squad.matches = squad.matches.filter(item => item.id !== matchId)
  saveState(state)
  return true
}

/** 发起队内约球场次（队长） */
export function addSquadMeetup(
  id: string,
  data: { title: string; venue: string; time: string; slots: number }
): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  squad.meetups.unshift({
    id: `mu_${Date.now()}`,
    title: data.title,
    venue: data.venue,
    time: data.time,
    slots: data.slots || 4,
    joined: true
  })
  saveState(state)
  return true
}

/** 报名 / 取消队内约球 */
export function toggleMeetupJoin(squadId: string, meetupId: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (squad) {
    const meetup = squad.meetups.find(item => item.id === meetupId)
    if (meetup) {
      meetup.joined = !meetup.joined
      saveState(state)
      return meetup.joined
    }
    return false
  }
  const key = `tennis_meetup_join_${squadId}_${meetupId}`
  const joined = Taro.getStorageSync(key) || false
  Taro.setStorageSync(key, !joined)
  return !joined
}

/** 发起队内接龙（队长） */
export function addSquadRollCall(
  id: string,
  data: { title: string; options: string[] }
): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  const counts: Record<string, number> = {}
  data.options.forEach(opt => (counts[opt] = 0))
  squad.rollCalls.unshift({
    id: `rc_${Date.now()}`,
    title: data.title,
    options: data.options,
    counts,
    myChoice: ''
  })
  saveState(state)
  return true
}

/** 参与接龙 */
export function voteRollCall(squadId: string, rollCallId: string, option: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === squadId)
  if (squad) {
    const rc = squad.rollCalls.find(item => item.id === rollCallId)
    if (!rc) return false
    if (rc.myChoice) {
      rc.counts[rc.myChoice] = Math.max(0, (rc.counts[rc.myChoice] || 0) - 1)
    }
    rc.myChoice = option
    rc.counts[option] = (rc.counts[option] || 0) + 1
    saveState(state)
    return true
  }
  const key = `tennis_rollcall_${squadId}_${rollCallId}`
  const current = Taro.getStorageSync(key) || {}
  if (current.choice) {
    current.counts[current.choice] = Math.max(0, (current.counts[current.choice] || 0) - 1)
  }
  current.choice = option
  current.counts = { ...(current.counts || {}), [option]: (current.counts[option] || 0) + 1 }
  Taro.setStorageSync(key, current)
  return true
}

/** 切换小队可见性（仅我的小队） */
export function toggleSquadVisibility(id: string): 'public' | 'private' | null {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return null
  squad.visibility = squad.visibility === 'public' ? 'private' : 'public'
  saveState(state)
  return squad.visibility
}

/** 给小队添加管理员（仅我的小队，mock：按昵称添加） */
export function addSquadAdmin(id: string, nickname: string): boolean {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  if (!squad) return false
  const name = nickname.trim()
  if (!name || squad.admins.includes(name)) return false
  squad.admins.push(name)
  // 同时记入 managedSquads，使该管理员能同步看到小队
  if (!state.managedSquads.includes(id)) {
    state.managedSquads.push(id)
  }
  saveState(state)
  return true
}

/** 复制邀请码（分享用） */
export function getSquadInviteCode(id: string): string {
  const state = readState()
  const squad = state.mySquads.find(item => item.id === id)
  return squad?.inviteCode || ''
}

export function getCircles(sportKey: string, sportName: string): Circle[] {
  const m = material(sportKey)
  const state = readState()
  const circles: Circle[] = [
    {
      id: 'c1',
      name: `${sportName}新手village`,
      emoji: '🌱',
      desc: '零基础入门、动作纠错、装备选购全都能问',
      detail: `面向${sportName}新手的交流圈：入门教程、动作纠错、装备选购、约练搭子，有问必答。每周三晚有线上答疑直播。`,
      members: 12480,
      todayPosts: 126,
      joined: true,
      posts: [
        { author: '新手小王', content: '第一次发帖！昨天终于把发球发出去了，超开心', time: '20 分钟前' },
        { author: '热心老张', content: '新手上路推荐先练好底线对拉，别急着学发球', time: '1 小时前' }
      ]
    },
    {
      id: 'c2',
      name: `${m.skills[0]}研究所`,
      emoji: '🔬',
      desc: `专注拆解${m.skills[0]}与${m.skills[1]}，慢动作视频交流`,
      detail: `用慢动作逐帧拆解${m.skills[0]}与${m.skills[1]}的技术细节，欢迎上传自己的动作视频求分析，也欢迎教练入驻。`,
      members: 5320,
      todayPosts: 48,
      joined: false,
      posts: [
        { author: '动作教练', content: '今天拆解了一个常见错误：引拍时手腕先动', time: '30 分钟前' },
        { author: '慢镜爱好者', content: '上传了 240fps 慢动作，大家帮忙看看', time: '2 小时前' }
      ]
    },
    {
      id: 'c3',
      name: '装备交流站',
      emoji: '🎒',
      desc: '拍/鞋/线/服装测评，二手交易与避坑指南',
      detail: '球拍、球鞋、球线、服装的测评与二手交易专区。发交易帖请注明成色和价格，交易风险自负。',
      members: 8916,
      todayPosts: 92,
      joined: true,
      posts: [
        { author: '拍子收藏家', content: '出 95 成新 Pro Staff，带线 850', time: '15 分钟前' },
        { author: '线材研究所', content: '新试了 53 磅聚酯线，手感偏硬但控制好', time: '1 小时前' }
      ]
    },
    {
      id: 'c4',
      name: `${m.stars[0]} 球迷会`,
      emoji: '⭐',
      desc: '比赛直播讨论、技术模仿与周边分享',
      detail: `${m.stars[0]}的球迷聚集地：赛事直播讨论、技术模仿、周边晒图。大赛期间有观赛局。`,
      members: 23104,
      todayPosts: 305,
      joined: false,
      posts: [
        { author: '十年老粉', content: '这次夺冠机会很大，状态比上赛季好太多', time: '10 分钟前' },
        { author: '数据党', content: '统计了下最近 10 场的一发得分率，惊人', time: '40 分钟前' }
      ]
    },
    {
      id: 'c5',
      name: '伤病与康复',
      emoji: '🩹',
      desc: '网球肘、膝伤、足踝防护，理疗师在线答疑',
      detail: '运动伤病互助圈：网球肘、肩袖、膝盖、足踝问题的经验分享与康复训练。紧急情况请就医，本圈不替代医嘱。',
      members: 3208,
      todayPosts: 21,
      joined: false,
      posts: [
        { author: '康复中的人', content: '网球肘三个月，分享我的康复动作清单', time: '50 分钟前' },
        { author: '理疗师李姐', content: '热身不到位是肩伤最大元凶，讲一下要点', time: '3 小时前' }
      ]
    }
  ]
  return circles.map(c => ({ ...c, joined: state.joinedCircles.includes(c.id) || c.joined }))
}

export function getSquads(sportKey: string, sportName: string, city: string): Squad[] {
  const m = material(sportKey)
  const state = readState()
  const squads: Squad[] = [
    {
      id: 'q1',
      code: 'GT-1024',
      name: m.teams[0],
      emoji: '🟢',
      district: `${city} · 南山区`,
      members: 28,
      level: 'NTRP 3.0-4.0',
      recruiting: true,
      detail: '南山区老牌俱乐部，每周二四固定训练，周六队内赛。欢迎 3.0 以上球友加入。',
      founder: '队长老陈',
      admins: ['队长老陈', '副队小李'],
      visibility: 'public',
      inviteCode: 'INVNS1024',
      applied: false,
      activities: [
        { id: 'a1', title: '固定训练', schedule: '每周二、四 19:00', desc: '南山区网球场，含热身与对拉', joined: false },
        { id: 'a2', title: '队内积分赛', schedule: '08-16 周六 09:00', desc: '单循环积分制，胜场记分', joined: false }
      ],
      challenges: [
        { id: 'ch1', title: '本周发球 200 个', target: 200, unit: '个', deadline: '本周日', creator: '队长老陈', joined: false, myProgress: 0 },
        { id: 'ch2', title: '正手多球 100 次', target: 100, unit: '次', deadline: '本周日', creator: '副队小李', joined: false, myProgress: 0 }
      ],
      matches: [],
      meetups: [
        { id: 'mu1', title: '周六下午练球局', venue: '南山区网球场 3 号场', time: '周六 15:00', slots: 4, joined: false }
      ],
      rollCalls: [
        { id: 'rc1', title: '周六训练谁参加？', options: ['去', '不去', '晚点到'], counts: { 去: 6, 不去: 2, 晚点到: 1 }, myChoice: '' }
      ]
    },
    {
      id: 'q2',
      code: 'GT-2048',
      name: m.teams[1],
      emoji: '🔵',
      district: `${city} · 福田区`,
      members: 42,
      level: '中级及以上',
      recruiting: true,
      detail: '福田区活跃度最高的球队，常参加市级业余联赛，有专业教练定期指导。',
      founder: '教练阿伟',
      admins: ['教练阿伟'],
      visibility: 'public',
      inviteCode: 'INVFT2048',
      applied: false,
      activities: [
        { id: 'b1', title: '教练指导课', schedule: '每周三 20:00', desc: '正手/发球专项，教练带队', joined: false },
        { id: 'b2', title: '联赛备战', schedule: '08-20 周六 14:00', desc: '市联赛赛前合练', joined: false }
      ],
      challenges: [],
      matches: [],
      meetups: [],
      rollCalls: []
    },
    {
      id: 'q3',
      code: 'GT-3072',
      name: m.teams[2],
      emoji: '🟠',
      district: `${city} · 宝安区`,
      members: 16,
      level: '不限水平',
      recruiting: false,
      detail: '宝安区的欢乐小队，水平不限，主要图个开心，周末约球为主。',
      founder: '张姐',
      admins: ['张姐'],
      visibility: 'public',
      inviteCode: 'INVBA3072',
      applied: false,
      activities: [
        { id: 'c1', title: '周末欢乐局', schedule: '每周六 15:00', desc: '不限水平，分组对抗', joined: false }
      ],
      challenges: [],
      matches: [],
      meetups: [],
      rollCalls: []
    },
    {
      id: 'q4',
      code: 'GT-4096',
      name: `晨练${sportName}小队`,
      emoji: '🌅',
      district: `${city} · 罗湖区`,
      members: 34,
      level: '入门友好',
      recruiting: true,
      detail: '每天早上 6:30-8:00 晨练局，新手友好，有老手带练。',
      founder: '晨练大叔',
      admins: ['晨练大叔'],
      visibility: 'public',
      inviteCode: 'INVCL4096',
      applied: false,
      activities: [
        { id: 'd1', title: '晨练局', schedule: '每天 6:30-8:00', desc: '新手友好，老手带练', joined: false }
      ],
      challenges: [],
      matches: [],
      meetups: [],
      rollCalls: []
    }
  ]
  return [...state.mySquads, ...squads].map(s => ({
    ...s,
    applied: state.appliedSquads.includes(s.id) || s.applied || state.memberSquads.includes(s.id),
    member: state.memberSquads.includes(s.id),
    managed: state.managedSquads.includes(s.id) || false,
    activities: (s.activities || []).map(activity => {
      const key = `tennis_squad_activity_join_${s.id}`
      const joined = Taro.getStorageSync(key) || []
      return { ...activity, joined: joined.includes(activity.id) || activity.joined }
    }),
    challenges: (s.challenges || []).map(challenge => ({
      ...challenge,
      // 我的挑战进度存本地
      myProgress: challenge.myProgress || 0,
      joined: challenge.joined || Taro.getStorageSync(`tennis_challenge_join_${s.id}_${challenge.id}`) || false
    })),
    matches: s.matches || [],
    meetups: s.meetups || [],
    rollCalls: s.rollCalls || []
  }))
}

export function getMatchEvents(sportKey: string, city: string): MatchEvent[] {
  const m = material(sportKey)
  const state = readState()
  const events: MatchEvent[] = [
    {
      id: 'e1',
      name: `${city}${m.events[0]}（第 8 届）`,
      date: '08-15 至 08-17',
      venue: '市体育中心',
      status: '报名中',
      format: '单打 / 双打',
      signed: 86,
      total: 128,
      organizer: '市体育总会',
      desc: '一年一度的城市业余公开赛，设单打与双打两个项目，冠亚季军有奖牌与奖品。要求自备球拍。',
      joined: false,
      participants: [
        { name: '林小球', level: 'NTRP 3.5' },
        { name: 'Ace 王', level: 'NTRP 4.0' },
        { name: '球拍收藏家', level: 'NTRP 2.5' }
      ]
    },
    {
      id: 'e2',
      name: m.events[1],
      date: '08-09 周六 09:00',
      venue: '南山体育公园',
      status: '报名中',
      format: '双打积分赛',
      signed: 22,
      total: 32,
      organizer: '南山网协',
      desc: '周末双打积分赛，循环赛制，胜场积分累计，赛季末有总决赛。可自行组队或现场配对。',
      joined: false,
      participants: [
        { name: '双子星', level: '双打 3.0' },
        { name: '跑动永动机', level: '双打 3.5' }
      ]
    },
    {
      id: 'e3',
      name: m.events[2],
      date: '08-02 周六 14:00',
      venue: '福田市民中心',
      status: '进行中',
      format: '小组循环',
      signed: 24,
      total: 24,
      organizer: '市民中心运营方',
      desc: '新秀挑战赛，面向 2.0-3.0 的新手，小组循环后淘汰，目的是以赛代练。',
      joined: false,
      participants: [
        { name: '新手小王', level: 'NTRP 2.5' },
        { name: '第一次参赛', level: 'NTRP 2.0' }
      ]
    },
    {
      id: 'e4',
      name: `7 月城市${m.events[0]}月赛`,
      date: '07-26 已结束',
      venue: '市体育中心',
      status: '已结束',
      format: '单打淘汰赛',
      signed: 64,
      total: 64,
      organizer: '市体育总会',
      desc: '7 月月赛已结束，冠军由 Ace 王获得。下一期月赛 8 月底开放报名。',
      joined: false,
      participants: [
        { name: 'Ace 王', level: '冠军' },
        { name: '林小球', level: '四强' }
      ]
    }
  ]
  return [...state.myEvents, ...events].map(e => ({
    ...e,
    joined: state.joinedEvents.includes(e.id) || e.myApplication === 'approved'
  }))
}

/* ================= 按 id 查详情（详情页用） ================= */

export function getHeadlineById(
  sportKey: string,
  sportName: string,
  icon: string,
  id: string
) {
  return getHeadlines(sportKey, sportName, icon).find(item => item.id === id)
}

export function getCircleById(sportKey: string, sportName: string, id: string) {
  return getCircles(sportKey, sportName).find(item => item.id === id)
}

export function getSquadById(
  sportKey: string,
  sportName: string,
  city: string,
  id: string
) {
  return getSquads(sportKey, sportName, city).find(item => item.id === id)
}

export function getEventById(sportKey: string, city: string, id: string) {
  return getMatchEvents(sportKey, city).find(item => item.id === id)
}
