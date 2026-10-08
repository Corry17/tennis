/**
 * 运行环境配置。
 *
 * USE_MOCK 的意义：
 * 后端没起或做纯前端预览时保持 true，所有 service 走本地 mock（现状）；
 * 后端就绪后改为 false，同一批 service 自动切到真实 HTTP 接口，页面代码无需改动。
 */

const ENV = process.env.NODE_ENV

/** 是否使用本地 mock 数据（不请求后端） */
export const USE_MOCK = true

/** 后端接口基址 */
export const BASE_URL =
  ENV === 'production'
    ? 'https://api.example.com/api'
    : 'http://localhost:3000/api'

/** 请求超时（毫秒）。视频上传另有超时，见 utils/upload.ts */
export const REQUEST_TIMEOUT = 15000

/** 业务成功码，后端统一返回 { code, message, data } */
export const SUCCESS_CODE = 0

/** token 失效的业务码，客户端需清会话并引导重新登录 */
export const UNAUTHORIZED_CODE = 401
