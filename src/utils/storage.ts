import Taro from '@tarojs/taro'

import { DEFAULT_CITY, DEFAULT_SPORT } from '../constants/plaza'
import type { UserProfile } from '../types/user'

/** 本地缓存键 */
const KEY_SESSION = 'tennis_session'
const KEY_PROFILE = 'tennis_profile'
const KEY_CITY = 'tennis_city'
const KEY_SPORT = 'tennis_sport'

/** 会话有效期 7 天，过期后需重新登录 */
const SESSION_TTL = 7 * 24 * 60 * 60 * 1000

export interface Session {
  token: string
  /** 登录平台：weapp / alipay / h5 */
  platform: string
  /** 登录时间戳 */
  loginAt: number
  /** 过期时间戳 */
  expireAt: number
}

export function getSession(): Session | null {
  const value = Taro.getStorageSync(KEY_SESSION)
  if (!value || typeof value !== 'object' || !value.token) return null
  // 过期即清理，避免拿着失效 token 请求后端
  if (value.expireAt && value.expireAt < Date.now()) {
    Taro.removeStorageSync(KEY_SESSION)
    return null
  }
  return value as Session
}

export function setSession(token: string, platform: string) {
  const now = Date.now()
  const session: Session = {
    token,
    platform,
    loginAt: now,
    expireAt: now + SESSION_TTL
  }
  Taro.setStorageSync(KEY_SESSION, session)
}

export function getToken(): string {
  return getSession()?.token || ''
}

export function isLoggedIn(): boolean {
  return !!getToken()
}

export function getProfile(): UserProfile | null {
  const value = Taro.getStorageSync(KEY_PROFILE)
  return value || null
}

export function setProfile(profile: UserProfile) {
  Taro.setStorageSync(KEY_PROFILE, profile)
}

/** 退出登录：清除会话与资料，保留城市/运动等浏览偏好 */
export function clearSession() {
  Taro.removeStorageSync(KEY_SESSION)
  Taro.removeStorageSync(KEY_PROFILE)
}

/** 注销账号：清空本地全部数据 */
export function clearAll() {
  Taro.clearStorageSync()
}

/** 广场当前城市 */
export function getCity(): string {
  return Taro.getStorageSync(KEY_CITY) || DEFAULT_CITY
}

export function setCity(city: string) {
  Taro.setStorageSync(KEY_CITY, city)
}

/** 广场当前运动项目 */
export function getSportKey(): string {
  return Taro.getStorageSync(KEY_SPORT) || DEFAULT_SPORT.key
}

export function setSportKey(key: string) {
  Taro.setStorageSync(KEY_SPORT, key)
}
