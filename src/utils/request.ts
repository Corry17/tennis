import Taro from '@tarojs/taro'

import {
  BASE_URL,
  REQUEST_TIMEOUT,
  SUCCESS_CODE,
  UNAUTHORIZED_CODE
} from '../config'
import { clearSession, getToken } from './storage'

/** 后端统一响应结构 */
export interface ApiResponse<T> {
  code: number
  message: string
  data: T
}

export interface RequestOptions {
  url: string
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'
  data?: Record<string, any>
  /** 是否在失败时自动 toast，默认 true */
  toast?: boolean
}

/** 业务异常，携带后端返回的 code 便于调用方分支处理 */
export class ApiError extends Error {
  code: number

  constructor(code: number, message: string) {
    super(message)
    this.code = code
  }
}

let redirecting = false

/** token 失效：清会话并引导重新登录，避免并发请求重复跳转 */
function handleUnauthorized() {
  clearSession()
  if (redirecting) return
  redirecting = true
  Taro.showToast({ title: '登录已过期，请重新登录', icon: 'none' })
  setTimeout(() => {
    Taro.navigateTo({ url: '/pages/login/index' })
    redirecting = false
  }, 800)
}

/**
 * 统一请求封装：自动注入 token、解包 data、失败抛 ApiError。
 */
export async function request<T>(options: RequestOptions): Promise<T> {
  const { url, method = 'GET', data, toast = true } = options
  const token = getToken()

  try {
    const res = await Taro.request<ApiResponse<T>>({
      url: `${BASE_URL}${url}`,
      method,
      data,
      timeout: REQUEST_TIMEOUT,
      header: {
        'content-type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {})
      }
    })

    // HTTP 层错误
    if (res.statusCode === 401) {
      handleUnauthorized()
      throw new ApiError(UNAUTHORIZED_CODE, '登录已过期')
    }
    if (res.statusCode < 200 || res.statusCode >= 300) {
      throw new ApiError(res.statusCode, `请求失败(${res.statusCode})`)
    }

    // 业务层错误
    const body = res.data
    if (!body || typeof body.code !== 'number') {
      throw new ApiError(-1, '响应格式异常')
    }
    if (body.code === UNAUTHORIZED_CODE) {
      handleUnauthorized()
      throw new ApiError(UNAUTHORIZED_CODE, body.message || '登录已过期')
    }
    if (body.code !== SUCCESS_CODE) {
      throw new ApiError(body.code, body.message || '请求失败')
    }

    return body.data
  } catch (err) {
    const error =
      err instanceof ApiError
        ? err
        : new ApiError(-1, (err as any)?.errMsg || '网络异常，请稍后重试')
    // 登录过期已单独提示，避免重复 toast
    if (toast && error.code !== UNAUTHORIZED_CODE) {
      Taro.showToast({ title: error.message, icon: 'none' })
    }
    console.error(`[request] ${method} ${url} failed:`, error.code, error.message)
    throw error
  }
}

export const get = <T>(url: string, data?: Record<string, any>, toast?: boolean) =>
  request<T>({ url, method: 'GET', data, toast })

export const post = <T>(url: string, data?: Record<string, any>, toast?: boolean) =>
  request<T>({ url, method: 'POST', data, toast })

export const put = <T>(url: string, data?: Record<string, any>, toast?: boolean) =>
  request<T>({ url, method: 'PUT', data, toast })

export const del = <T>(url: string, data?: Record<string, any>, toast?: boolean) =>
  request<T>({ url, method: 'DELETE', data, toast })
