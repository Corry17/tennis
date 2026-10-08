/** 用户资料相关的选项常量（字段设计见 docs/网球小程序需求文档.md 2.1.1） */

export const GENDER_OPTIONS = ['男', '女']

export const YEARS_OPTIONS = ['<1年', '1-3年', '3-5年', '5年以上']

export const HAND_OPTIONS = ['右手', '左手']

export const BACKHAND_OPTIONS = ['双反', '单反']

/** NTRP 1.0 ~ 7.0，步进 0.5 */
export const NTRP_OPTIONS = Array.from({ length: 13 }, (_, i) =>
  (1 + i * 0.5).toFixed(1)
)

/** 出生年份：当前年份往前 80 年 */
export const BIRTH_YEAR_OPTIONS = (() => {
  const current = new Date().getFullYear()
  return Array.from({ length: 80 }, (_, i) => String(current - i))
})()

export const INTRO_MAX_LENGTH = 100

/**
 * H5 降级用的城市候选项。
 * Taro 的 H5 Picker 不支持 mode='region'（会返回索引而非地区名），
 * 所以浏览器预览环境改用 selector 选城市。
 */
export const CITY_OPTIONS = [
  '北京', '上海', '广州', '深圳', '杭州', '成都',
  '武汉', '南京', '西安', '重庆', '苏州', '天津',
  '长沙', '青岛', '厦门', '郑州'
]
