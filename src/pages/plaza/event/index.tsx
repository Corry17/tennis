import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import { SPORTS } from '../../../constants/plaza'
import { getEventById, toggleEventJoin } from '../../../services/plazaFeed'
import type { MatchEvent } from '../../../services/plazaFeed'
import { getCity, getSportKey } from '../../../utils/storage'
import '../detail.scss'
import './index.scss'
import NavBar from '../../../components/NavBar'

const STATUS_CLASS: Record<string, string> = {
  报名中: 'is-open',
  进行中: 'is-live',
  已结束: 'is-done'
}

export default function EventDetail() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const [event, setEvent] = useState<MatchEvent | undefined>(() =>
    getEventById(sport.key, getCity(), id)
  )

  if (!event) {
    return (
      <View className='detail-missing'>
        <Text>赛事不存在</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }

  const canJoin = event.status === '报名中'

  const handleJoin = () => {
    if (!canJoin) {
      Taro.showToast({ title: '该赛事当前不可报名', icon: 'none' })
      return
    }
    const joined = toggleEventJoin(event.id)
    setEvent({
      ...event,
      joined,
      signed: joined ? event.signed + 1 : Math.max(0, event.signed - 1)
    })
    Taro.showToast({
      title: joined ? '报名成功！' : '已取消报名',
      icon: 'none'
    })
  }

  const percent = Math.min(100, Math.round((event.signed / event.total) * 100))

  return (
    <View className='detail-page'>
      <NavBar title='赛事详情' />
      {/* 赛事头卡 */}
      <View className='ed__hero'>
        <View className='ed__head'>
          <Text className='ed__name'>{event.name}</Text>
          <Text className={`ed__status ${STATUS_CLASS[event.status]}`}>
            {event.status}
          </Text>
        </View>
        <View className='ed__info'>🗓 {event.date}</View>
        <View className='ed__info'>📍 {event.venue} · {event.format}</View>
        <View className='ed__info'>🏛 主办：{event.organizer}</View>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>报名进度</Text>
        <View className='ed__progress'>
          <View className='ed__bar'>
            <View className='ed__bar-inner' style={{ width: `${percent}%` }} />
          </View>
          <Text className='ed__count'>{event.signed}/{event.total} 人</Text>
        </View>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>赛事说明</Text>
        <Text className='ed__desc'>{event.desc}</Text>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>已报名（最近）</Text>
        {event.participants.map((participant, index) => (
          <View key={index} className='ed__participant'>
            <View className='ed__avatar'>{participant.name.slice(0, 1)}</View>
            <View className='ed__pinfo'>
              <Text className='ed__pname'>{participant.name}</Text>
              <Text className='ed__plevel'>{participant.level}</Text>
            </View>
          </View>
        ))}
        {event.joined && (
          <View className='ed__participant'>
            <View className='ed__avatar ed__avatar--me'>我</View>
            <View className='ed__pinfo'>
              <Text className='ed__pname'>我（已报名）</Text>
              <Text className='ed__plevel'>待确认</Text>
            </View>
          </View>
        )}
      </View>

      <View className={`main-btn ${event.joined ? 'is-off' : ''}`} onClick={handleJoin}>
        {event.joined ? '已报名 · 点击取消' : canJoin ? '立即报名' : '报名已截止'}
      </View>
    </View>
  )
}