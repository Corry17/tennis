import type { LoginResult, UserProfile } from '../types/user'
import { del, get, post, put } from '../utils/request'

/** 认证与用户相关接口 */

export interface LoginPayload {
  platform: string
  /** 微信 wx.login 的 code / 支付宝 my.getAuthCode 的 authCode */
  code: string
}

export interface LoginResponse extends LoginResult {
  /** token 有效期（秒） */
  expiresIn: number
}

/** POST /auth/login —— code 换 openid 并签发 token */
export const apiLogin = (payload: LoginPayload) =>
  post<LoginResponse>('/auth/login', payload)

/** POST /auth/logout */
export const apiLogout = () => post<null>('/auth/logout')

/** GET /user/profile */
export const apiGetProfile = () => get<UserProfile | null>('/user/profile')

/** PUT /user/profile */
export const apiUpdateProfile = (profile: UserProfile) =>
  put<UserProfile>('/user/profile', profile)

export interface UserStats {
  posts: number
  likes: number
  comments: number
}

/** GET /user/stats */
export const apiGetStats = () => get<UserStats>('/user/stats')

/** DELETE /user/account —— 账号注销与数据删除 */
export const apiDeleteAccount = () => del<null>('/user/account')
