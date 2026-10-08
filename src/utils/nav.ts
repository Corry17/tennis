import Taro from '@tarojs/taro'

/**
 * 自定义 TabBar 页之间的切换。
 * 原生 tabBar 已移除（中间圆形凸起按钮原生不支持），
 * 使用 redirectTo 替换当前页，保持页面栈干净。
 */
export function goTab(url: string) {
  Taro.redirectTo({ url })
}
