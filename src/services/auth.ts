import Taro from '@tarojs/taro'

import {
  apiDeleteAccount,
  apiGetProfile,
  apiGetStats,
  apiLogin,
  apiLogout,
  apiUpdateProfile,
  UserStats
} from '../api/user'
import { USE_MOCK } from '../config'
import type { LoginResult, UserProfile } from '../types/user'
import { isProfileComplete } from '../utils/profile'
import { uploadFile } from '../utils/upload'
import {
  clearAll,
  clearSession,
  getProfile,
  setProfile,
  setSession
} from '../utils/storage'

const PLATFORM = process.env.TARO_ENV

/**
 * 登录：
 * - 微信端 Taro.login 映射 wx.login，获取临时 code
 * - 支付宝端 Taro.login 映射 my.getAuthCode，获取 authCode
 * code 交由后端换 openid 并签发 token（USE_MOCK 为 true 时本地伪造）。
 */
export async function login(): Promise<LoginResult> {
  let code = ''
  if (PLATFORM === 'h5') {
    // 浏览器预览环境无平台登录能力，直接 mock code
    code = `h5_${Date.now()}`
  } else {
    const res = await Taro.login()
    code = res.code
  }

  if (!USE_MOCK) {
    const result = await apiLogin({ platform: PLATFORM, code })
    setSession(result.token, PLATFORM)
    // 登录成功后拉取服务端资料并缓存，供页面同步渲染
    const profile = await apiGetProfile()
    if (profile) setProfile(profile)
    return { token: result.token, profileCompleted: result.profileCompleted }
  }

  console.log(`[auth] mock login, platform=${PLATFORM}, code=${code}`)
  const token = `mock_${PLATFORM}_${code || Date.now()}`
  setSession(token, PLATFORM)
  return {
    token,
    profileCompleted: isProfileComplete(getProfile())
  }
}

/** 平台昵称头像 */
export interface PlatformUserInfo {
  nickname?: string
  avatar?: string
}

/**
 * 获取平台用户头像昵称。
 * - 支付宝：my.getOpenUserInfo 一次性拿到昵称+头像
 * - 微信：头像需用 Button open-type="chooseAvatar"，昵称需用 Input type="nickname"，
 *   平台已不支持静默获取，故此处返回空，由页面侧组件承担
 * - H5：无该能力，返回空，回退为手动选图 + 手填昵称
 */
export async function getPlatformUserInfo(): Promise<PlatformUserInfo> {
  if (PLATFORM !== 'alipay') return {}
  return new Promise(resolve => {
    // @ts-ignore 支付宝端全局 API
    my.getOpenUserInfo({
      success: (res: { response: string }) => {
        try {
          const info = JSON.parse(res.response).response || {}
          resolve({ nickname: info.nickName, avatar: info.avatar })
        } catch (err) {
          console.error('[auth] parse alipay user info failed', err)
          resolve({})
        }
      },
      fail: () => resolve({})
    })
  })
}

/**
 * 保存个人资料。
 * 远端模式下头像若为本地临时路径，先直传 OSS 再提交地址。
 */
export async function saveProfile(profile: UserProfile): Promise<void> {
  if (!USE_MOCK) {
    let payload = profile
    const isRemoteAvatar = /^https?:\/\//.test(profile.avatar)
    if (profile.avatar && !isRemoteAvatar) {
      payload = { ...profile, avatar: await uploadFile(profile.avatar, 'avatar') }
    }
    const saved = await apiUpdateProfile(payload)
    setProfile(saved)
    return
  }
  await new Promise(resolve => setTimeout(resolve, 300))
  setProfile(profile)
}

/** 拉取个人主页统计 */
export async function fetchStats(): Promise<UserStats | null> {
  if (!USE_MOCK) return apiGetStats()
  return null
}

/** 退出登录 */
export async function logout() {
  if (!USE_MOCK) {
    // 服务端失败不应阻止本地登出
    await apiLogout().catch(() => undefined)
  }
  clearSession()
}

/** 注销账号并删除数据（需求文档 3 非功能需求） */
export async function deleteAccount(): Promise<void> {
  if (!USE_MOCK) {
    await apiDeleteAccount()
    clearAll()
    return
  }
  await new Promise(resolve => setTimeout(resolve, 500))
  clearAll()
}
