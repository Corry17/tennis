/** 用户与个人资料类型定义 */

export interface UserProfile {
  /** 昵称 */
  nickname: string
  /** 头像（本地临时路径或 CDN 地址） */
  avatar: string
  /** 性别 */
  gender: '男' | '女' | ''
  /** 出生年份，如 "1995"，可选 */
  birthYear: string
  /** 球龄 */
  years: string
  /** 持拍手 */
  hand: string
  /** 反手类型，可选 */
  backhand: string
  /** 常驻地区，如 ["广东省", "深圳市", "南山区"] */
  region: string[]
  /** 自评水平 NTRP，如 "3.0" */
  ntrp: string
  /** 个人简介，100 字以内 */
  intro: string
}

export interface LoginResult {
  /** 后端签发的会话 token（原型阶段为 mock 值） */
  token: string
  /** 是否已完善个人资料，未完善则引导进入资料录入页 */
  profileCompleted: boolean
}

export const EMPTY_PROFILE: UserProfile = {
  nickname: '',
  avatar: '',
  gender: '',
  birthYear: '',
  years: '',
  hand: '',
  backhand: '',
  region: [],
  ntrp: '',
  intro: ''
}
