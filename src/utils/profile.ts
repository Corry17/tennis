import type { UserProfile } from '../types/user'

/** 资料字段完善度配置（需求文档 2.1.1） */
const FIELDS: { key: keyof UserProfile; label: string; required: boolean }[] = [
  { key: 'avatar', label: '头像', required: false },
  { key: 'nickname', label: '昵称', required: true },
  { key: 'gender', label: '性别', required: true },
  { key: 'birthYear', label: '出生年份', required: false },
  { key: 'years', label: '球龄', required: true },
  { key: 'hand', label: '持拍手', required: true },
  { key: 'backhand', label: '反手类型', required: false },
  { key: 'region', label: '常驻地区', required: true },
  { key: 'ntrp', label: '自评水平', required: true },
  { key: 'intro', label: '个人简介', required: false }
]

function filled(profile: UserProfile, key: keyof UserProfile): boolean {
  const value = profile[key]
  return Array.isArray(value) ? value.length > 0 : !!value
}

/** 计算资料完善度百分比与缺失项 */
export function getCompleteness(profile: UserProfile | null): {
  percent: number
  missing: string[]
} {
  if (!profile) return { percent: 0, missing: FIELDS.map(f => f.label) }
  const missing = FIELDS.filter(f => !filled(profile, f.key)).map(f => f.label)
  const percent = Math.round(((FIELDS.length - missing.length) / FIELDS.length) * 100)
  return { percent, missing }
}

/** 必填项是否齐全（决定能否申请评分、参与约球） */
export function isProfileComplete(profile: UserProfile | null): boolean {
  if (!profile) return false
  return FIELDS.filter(f => f.required).every(f => filled(profile, f.key))
}
