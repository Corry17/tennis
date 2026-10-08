import { ReactNode, useEffect, useState } from 'react'
import { Input, Text, View } from '@tarojs/components'

import './index.scss'

interface PromptModalProps {
  visible: boolean
  title: string
  placeholder?: string
  /** 初始值，用于重命名场景 */
  defaultValue?: string
  maxlength?: number
  /** 输入框上方的附加内容（如候选列表） */
  children?: ReactNode
  onCancel: () => void
  onConfirm: (value: string) => void
}

/**
 * 跨端文本输入弹窗。
 *
 * 不用 Taro.showModal({ editable: true })：该能力仅微信支持，
 * 支付宝需改用 my.prompt，H5 也不支持，行为不一致。
 * 这里用普通组件实现，三端表现统一。
 */
export default function PromptModal({
  visible,
  title,
  placeholder,
  defaultValue = '',
  maxlength = 20,
  children,
  onCancel,
  onConfirm
}: PromptModalProps) {
  const [value, setValue] = useState(defaultValue)

  // 每次打开重置为默认值
  useEffect(() => {
    if (visible) setValue(defaultValue)
  }, [visible, defaultValue])

  if (!visible) return null

  return (
    <View className='prompt' onClick={onCancel}>
      <View className='prompt__box' onClick={e => e.stopPropagation()}>
        <Text className='prompt__title'>{title}</Text>
        {children}
        <Input
          className='prompt__input'
          placeholder={placeholder}
          maxlength={maxlength}
          value={value}
          focus
          onInput={e => setValue(e.detail.value)}
          onConfirm={() => onConfirm(value.trim())}
        />
        <View className='prompt__actions'>
          <View className='prompt__btn' onClick={onCancel}>
            取消
          </View>
          <View
            className='prompt__btn prompt__btn--primary'
            onClick={() => onConfirm(value.trim())}
          >
            确定
          </View>
        </View>
      </View>
    </View>
  )
}
