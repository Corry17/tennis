import Taro from '@tarojs/taro'
import { isLoggedIn } from '../utils/storage'

/** 本机功能存储；不宣称已同步云端。坏缓存按调用方的字段规则过滤。 */
export function readLocal(key: string): unknown {
  try { return Taro.getStorageSync(key) } catch { return undefined }
}

export function saveLocal(key: string, value: unknown): void {
  try { Taro.setStorageSync(key, value) } catch {
    throw new Error('保存失败，请检查本机存储空间后重试')
  }
}

export function requireLocalLogin(): void {
  if (!isLoggedIn()) throw new Error('请先登录')
}

export function boundedText(value: unknown, label: string, max: number, optional = false): string {
  const text = typeof value === 'string' ? value.trim() : ''
  if ((!optional && !text) || text.length > max) throw new Error(`${label}需为${optional ? '0' : '1'}～${max}字`)
  return text
}

let sequence = 0
export function localId(prefix: string): string {
  return `${prefix}_${Date.now()}_${++sequence}_${Math.random().toString(36).slice(2, 8)}`
}

/** 书签只接受普通 HTTP(S) 地址，不执行脚本、不抓取外站内容。 */
export function safeBookmark(value: string): string {
  const url = boundedText(value, '链接', 2048)
  if (!/^https?:\/\/[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/i.test(url)) {
    throw new Error('链接需为完整的 http 或 https 地址，不可含账号密码')
  }
  return url
}
