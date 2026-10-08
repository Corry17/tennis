import Taro from '@tarojs/taro'

import { isLoggedIn } from './storage'

/** 各端注入的内部参数，回跳时需剔除 */
const INTERNAL_PARAMS = ['redirect', 'stamp']

function isInternalParam(key: string): boolean {
  // H5 会注入 $taroTimestamp 之类的内部字段
  return INTERNAL_PARAMS.includes(key) || key.startsWith('$')
}

/**
 * 取当前页面的完整路径（含 query），用于登录后回跳。
 * 不同端拿路径的方式不一致，这里做兼容：
 * - Taro.getCurrentInstance().router 提供 path 与 params
 * - 兜底用页面栈里的 route / options
 */
function getCurrentPageUrl(): string {
  const pages = Taro.getCurrentPages()
  const current = pages[pages.length - 1] as any
  const router = (Taro.getCurrentInstance?.() as any)?.router

  const rawPath: string = router?.path || current?.route || ''
  if (!rawPath) return ''

  // 各端返回的 path 可能带/不带前导斜杠，也可能已带 query，统一归一化
  const path = `/${rawPath.replace(/^\/+/, '').split('?')[0]}`

  const params: Record<string, any> = router?.params || current?.options || {}
  const query = Object.entries(params)
    .filter(([key, value]) => !isInternalParam(key) && value !== undefined && value !== null && value !== '')
    .map(([key, value]) => `${key}=${value}`)
    .join('&')

  return query ? `${path}?${query}` : path
}

/**
 * 登录守卫：未登录时提示并跳转登录页，登录完成后自动回到当前页。
 * @returns 已登录返回 true，未登录返回 false（调用方应中断后续操作）
 */
export function ensureLogin(message = '登录后即可使用'): boolean {
  if (isLoggedIn()) return true

  const redirect = encodeURIComponent(getCurrentPageUrl())
  Taro.showToast({ title: message, icon: 'none' })
  setTimeout(() => {
    const query = redirect ? `?redirect=${redirect}` : ''
    Taro.navigateTo({ url: `/pages/login/index${query}` })
  }, 600)
  return false
}
