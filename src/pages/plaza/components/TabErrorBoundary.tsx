import { Component, ReactNode } from 'react'
import { Text, View } from '@tarojs/components'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
}

/**
 * 简单错误边界：单个 tab 内容渲染出错时，
 * 只显示错误提示，不拖垮整个广场页（其余 tab 仍可用）。
 */
export default class TabErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false }

  static getDerivedStateFromError(): State {
    return { hasError: true }
  }

  componentDidCatch(error: Error) {
    console.error('[plaza tab] render error:', error.message)
  }

  render() {
    if (this.state.hasError) {
      return (
        <View className='feed__empty'>
          <Text className='feed__empty-icon'>⚠️</Text>
          <Text className='feed__empty-text'>内容加载出错，请稍后重试</Text>
        </View>
      )
    }
    return this.props.children
  }
}
