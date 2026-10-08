import { useEffect, useState } from 'react'
import Taro from '@tarojs/taro'
import { Input, Slider, Text, View } from '@tarojs/components'

import { CHECK_IN_KINDS, CheckIn, saveCheckIn } from '../../../services/growth'
import './CheckInModal.scss'

interface Props {
  visible: boolean
  /** YYYY-MM-DD */
  date: string
  /** 已有记录时用于回填 */
  defaults?: CheckIn
  onCancel: () => void
  onSaved: () => void
}

/** 打卡录入弹窗：时长、类型、状态、备注 */
export default function CheckInModal({
  visible,
  date,
  defaults,
  onCancel,
  onSaved
}: Props) {
  const [minutes, setMinutes] = useState(60)
  const [kind, setKind] = useState(CHECK_IN_KINDS[0])
  const [feeling, setFeeling] = useState(3)
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)

  // 每次打开按已有记录回填，避免残留上一次的输入
  useEffect(() => {
    if (!visible) return
    setMinutes(defaults?.minutes || 60)
    setKind(defaults?.kind || CHECK_IN_KINDS[0])
    setFeeling(defaults?.feeling || 3)
    setNote(defaults?.note && !defaults.auto ? defaults.note : '')
  }, [visible, defaults])

  if (!visible) return null

  const submit = async () => {
    setSaving(true)
    try {
      await saveCheckIn({ date, minutes, kind, feeling, note })
      Taro.showToast({ title: '已记录', icon: 'success' })
      onSaved()
    } catch (err) {
      Taro.showToast({ title: (err as Error).message || '保存失败', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  return (
    <View className='checkin' onClick={onCancel}>
      <View className='checkin__box' onClick={e => e.stopPropagation()}>
        <Text className='checkin__title'>{date} 打球记录</Text>

        <View className='checkin__row'>
          <Text className='checkin__label'>时长</Text>
          <Text className='checkin__value'>{minutes} 分钟</Text>
        </View>
        <Slider
          min={0}
          max={240}
          step={15}
          value={minutes}
          activeColor='#2E7D32'
          blockColor='#2E7D32'
          showValue={false}
          onChange={e => setMinutes(e.detail.value)}
        />

        <View className='checkin__label checkin__label--block'>类型</View>
        <View className='checkin__chips'>
          {CHECK_IN_KINDS.map(item => (
            <View
              key={item}
              className={`checkin__chip ${item === kind ? 'is-active' : ''}`}
              onClick={() => setKind(item)}
            >
              {item}
            </View>
          ))}
        </View>

        <View className='checkin__label checkin__label--block'>今天感觉</View>
        <View className='checkin__stars'>
          {[1, 2, 3, 4, 5].map(level => (
            <Text
              key={level}
              className='checkin__star'
              onClick={() => setFeeling(level)}
            >
              {level <= feeling ? '★' : '☆'}
            </Text>
          ))}
        </View>

        <Input
          className='checkin__note'
          placeholder='备注（可选）：练了什么、和谁打'
          maxlength={100}
          value={note}
          onInput={e => setNote(e.detail.value)}
        />

        <View className='checkin__actions'>
          <View className='checkin__btn' onClick={onCancel}>取消</View>
          <View
            className={`checkin__btn checkin__btn--primary ${saving ? 'is-saving' : ''}`}
            onClick={submit}
          >
            {saving ? '保存中…' : '保存'}
          </View>
        </View>
      </View>
    </View>
  )
}
