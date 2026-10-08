/** 广场页常量：专题分类与城市数据 */

/**
 * 专题主题：每个专题有独立的配色与图标，广场头部随专题换肤。
 */
export interface SportTheme {
  /** 头部渐变（两段，v2 收敛） */
  gradient: [string, string]
  /** 选中 tab 的荧光色 */
  accent: string
  /** 强调文字色（头部内） */
  textOnAccent: string
  /** 强调按钮/选中文字色（内容区） */
  primary: string
  /** 浅色背景（头像/标签底） */
  soft: string
}

export interface Sport {
  key: string
  name: string
  icon: string
  theme: SportTheme
}

/** 各专题主题定义 */
export const SPORT_THEMES: Record<string, SportTheme> = {
  tennis: {
    gradient: ['#14532d', '#1e6b2e'],
    accent: '#d5f000',
    textOnAccent: '#1b4d23',
    primary: '#1e6b2e',
    soft: '#e8f5e9'
  },
  football: {
    gradient: ['#1e3a5f', '#2563a8'],
    accent: '#ffd700',
    textOnAccent: '#3a2d00',
    primary: '#1d5f99',
    soft: '#e8f1f9'
  },
  basketball: {
    gradient: ['#7c2d12', '#c2410c'],
    accent: '#ffb300',
    textOnAccent: '#4a1f00',
    primary: '#c2560f',
    soft: '#fdf0e3'
  },
  badminton: {
    gradient: ['#312e81', '#4f46e5'],
    accent: '#7ef0d4',
    textOnAccent: '#0b3d33',
    primary: '#3c5590',
    soft: '#e9eefb'
  },
  pingpong: {
    gradient: ['#881337', '#be123c'],
    accent: '#ffd93d',
    textOnAccent: '#5c2a00',
    primary: '#a0303f',
    soft: '#fdecee'
  }
}

export const SPORTS: Sport[] = [
  { key: 'tennis', name: '网球', icon: '🎾', theme: SPORT_THEMES.tennis },
  { key: 'football', name: '足球', icon: '⚽', theme: SPORT_THEMES.football },
  { key: 'basketball', name: '篮球', icon: '🏀', theme: SPORT_THEMES.basketball },
  { key: 'badminton', name: '羽毛球', icon: '🏸', theme: SPORT_THEMES.badminton },
  { key: 'pingpong', name: '乒乓球', icon: '🏓', theme: SPORT_THEMES.pingpong }
]

/** 专题顺序：网球 → 足球 → 篮球 → 羽毛球 → 乒乓球 */
export const SPORT_ORDER = SPORTS.map(s => s.key)

export const DEFAULT_SPORT = SPORTS[0]

/** 推荐城市 */
export const RECOMMEND_CITIES = ['北京', '上海', '广州', '深圳']

/** 热门城市 */
export const HOT_CITIES = [
  '杭州', '成都', '武汉', '南京', '西安', '重庆',
  '苏州', '天津', '长沙', '青岛', '厦门', '郑州'
]

export const DEFAULT_CITY = '深圳'

/** 广场顶级 tab */
export interface PlazaTab {
  key: string
  name: string
}

export const PLAZA_TABS: PlazaTab[] = [
  { key: 'headline', name: '头条' },
  { key: 'forum', name: '论坛' },
  { key: 'circle', name: '圈子' },
  { key: 'squad', name: '小队' },
  { key: 'match', name: '赛事' }
]

/** 默认停留在「头条」 */
export const DEFAULT_TAB = PLAZA_TABS[0]
