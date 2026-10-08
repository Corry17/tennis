import Taro from '@tarojs/taro'
import { USE_MOCK } from '../config'
import { readLocal, requireLocalLogin, saveLocal } from './localData'

export interface Court {
  id: string; name: string; city: string; address: string; courts: number
  lights: boolean; price: string; tags: string[]; favorite?: boolean
  latitude?: number; longitude?: number
}

/** 仅供界面体验的历史示例；未接入 POI，不能作为实际报价或营业信息。 */
const COURTS: Court[] = [
  { id: 'c1', city: '深圳', name: '大沙河公园网球场', address: '南山区大沙河公园北门', courts: 4, lights: true, price: '60-120 元/时', tags: ['环境好', '停车方便'] },
  { id: 'c2', city: '深圳', name: '深圳湾体育中心网球场', address: '南山区滨海大道 3001 号', courts: 6, lights: true, price: '80-200 元/时', tags: ['标准场', '专业灯光'] },
  { id: 'c3', city: '深圳', name: '华侨城网球场', address: '南山区华侨城生态广场', courts: 3, lights: false, price: '50-100 元/时', tags: ['环境好', '需预约'] },
  { id: 'c4', city: '深圳', name: '福田体育公园网球中心', address: '福田区福强路 3030 号', courts: 8, lights: true, price: '70-150 元/时', tags: ['场地多', '可教学'] },
  { id: 'c5', city: '深圳', name: '笔架山网球中心', address: '福田区笔架山公园', courts: 4, lights: true, price: '50-100 元/时', tags: ['公园环境', '平价'] },
  { id: 'c6', city: '深圳', name: '宝安体育馆网球场', address: '宝安区宝安大道 2121 号', courts: 5, lights: true, price: '60-120 元/时', tags: ['室内场', '停车位多'] }
]
const KEY = 'tennis_court_favorites'
const favorites = (): string[] => {
  const raw = readLocal(KEY)
  return Array.isArray(raw) ? raw.filter(id => typeof id === 'string') : []
}
export function getCourts(city: string, keyword = '', onlyFavorite = false): Court[] {
  if (!USE_MOCK) return []
  const ids = favorites(), query = keyword.trim().toLowerCase()
  return COURTS.filter(c => c.city === city.replace(/市$/, '') && `${c.name} ${c.address}`.toLowerCase().includes(query) && (!onlyFavorite || ids.includes(c.id)))
    .map(c => ({ ...c, favorite: ids.includes(c.id) }))
}
export function toggleCourtFavorite(id: string): void {
  requireLocalLogin()
  if (!COURTS.some(c => c.id === id)) throw new Error('球场不存在')
  const ids = favorites()
  saveLocal(KEY, ids.includes(id) ? ids.filter(v => v !== id) : [...ids, id])
}

export function getCourtMapUrl(court: Pick<Court, 'city' | 'name'>): string {
  return `https://uri.amap.com/search?keyword=${encodeURIComponent(court.name)}&city=${encodeURIComponent(court.city)}&callnative=0`
}

/** 未有核实坐标时让用户在地图选点，不臆造经纬度。 */
export async function navigateCourt(court: Court): Promise<'opened' | 'copied' | 'cancelled'> {
  if (process.env.TARO_ENV === 'h5' && typeof window !== 'undefined') {
    const popup = window.open(getCourtMapUrl(court), '_blank')
    if (popup) { popup.opener = null; return 'opened' }
  } else {
    try {
      const point = Number.isFinite(court.latitude) && Number.isFinite(court.longitude)
        ? { latitude: court.latitude!, longitude: court.longitude!, name: court.name, address: court.address }
        : await Taro.chooseLocation({})
      await Taro.openLocation({ latitude: point.latitude, longitude: point.longitude, name: point.name, address: point.address })
      return 'opened'
    } catch (error) {
      if (/cancel/i.test((error as { errMsg?: string })?.errMsg || '')) return 'cancelled'
    }
  }
  await Taro.setClipboardData({ data: `${court.city} ${court.name} ${court.address}` })
  return 'copied'
}
