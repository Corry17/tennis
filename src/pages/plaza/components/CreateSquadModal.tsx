import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Input, ScrollView, Text, View } from '@tarojs/components'
import './CreateSquadModal.scss'

const EMOJI_OPTIONS = ['🎾', '🏆', '🔥', '⭐', '💪', '🎯', '👑', '🔱', '⚡', '🟢']
const LEVEL_OPTIONS = ['不限水平', 'NTRP 1.0-2.0', 'NTRP 2.5-3.0', 'NTRP 3.5-4.0', 'NTRP 4.5+']

interface Props {
  visible: boolean
  onClose?: () => void
  onCancel?: () => void
  onConfirm: (data: { emoji: string; name: string; visibility: 'public' | 'private'; level: string; detail: string }) => void
}

export default function CreateSquadModal({ visible, onClose, onCancel, onConfirm }: Props) {
  const close = onClose || onCancel || (() => {})
  const [emoji, setEmoji] = useState('🎾')
  const [name, setName] = useState('')
  const [visibility, setVisibility] = useState<'public' | 'private'>('public')
  const [level, setLevel] = useState('不限水平')
  const [detail, setDetail] = useState('')

  if (!visible) return null

  const handleConfirm = () => {
    if (!name.trim()) {
      Taro.showToast({ title: '请输入小队名称', icon: 'none' })
      return
    }
    onConfirm({ emoji, name: name.trim(), visibility, level, detail: detail.trim() })
  }

  return (
    <View className='sh-modal sqd__modal'>
      <View className='sh-modal__panel sqd__modal-panel' onClick={e => e.stopPropagation()}>
        <ScrollView scrollY className='sqd__modal-scroll'>
          <Text className='sqd__modal-title'>创建小队</Text>

          {/* 队徽 */}
          <Text className='sqd__modal-label'>选择队徽</Text>
          <View className='sqd__modal-emojis'>
            {EMOJI_OPTIONS.map(item => (
              <View
                key={item}
                className={`sqd__modal-emoji ${emoji === item ? 'is-active' : ''}`}
                onClick={() => setEmoji(item)}
              >
                <Text>{item}</Text>
              </View>
            ))}
          </View>

          {/* 队名 */}
          <Input className='sqd__modal-input' placeholder='小队名称' maxlength={16} value={name} onInput={e => setName(e.detail.value)} />

          {/* 可见性 */}
          <Text className='sqd__modal-label'>可见性</Text>
          <View className='sqd__modal-seg'>
            {[
              { key: 'public' as const, label: '公开' },
              { key: 'private' as const, label: '私密' }
            ].map(item => (
              <View
                key={item.key}
                className={`sqd__modal-seg-item ${visibility === item.key ? 'is-active' : ''}`}
                onClick={() => setVisibility(item.key)}
              >
                {item.label}
              </View>
            ))}
          </View>

          {/* 水平要求 */}
          <Text className='sqd__modal-label'>水平要求</Text>
          <View className='sqd__modal-chips'>
            {LEVEL_OPTIONS.map(item => (
              <View key={item} className={`sqd__modal-chip ${level === item ? 'is-active' : ''}`} onClick={() => setLevel(item)}>
                <Text>{item}</Text>
              </View>
            ))}
          </View>

          {/* 简介 */}
          <Input className='sqd__modal-input' placeholder='小队简介（选填）' maxlength={40} value={detail} onInput={e => setDetail(e.detail.value)} />
        </ScrollView>

        <View className='sh-modal__acts'>
          <View className='sh-modal__btn sh-modal__btn--no' onClick={close}>取消</View>
          <View className='sh-modal__btn sh-modal__btn--ok' onClick={handleConfirm}>创建</View>
        </View>
      </View>
    </View>
  )
}