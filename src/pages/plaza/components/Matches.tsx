import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Input, Text, View } from '@tarojs/components'

import { Sport } from '../../../constants/plaza'
import { createEvent, getMatchEvents } from '../../../services/plazaFeed'

interface Props {
  sport: Sport
  city: string
  /** 全局搜索关键词（按赛事名称过滤） */
  keyword?: string
}

const STATUS_CLASS: Record<string, string> = {
  报名中: 'is-open',
  进行中: 'is-live',
  已结束: 'is-done'
}

/** 赛事：同城赛事列表，点卡片进详情（详情里可报名/取消） */
export default function Matches({ sport, city, keyword = '' }: Props) {
  const [createVisible, setCreateVisible] = useState(false)
  const [form, setForm] = useState({ name: '', date: '', venue: '', total: '32' })
  const [materials, setMaterials] = useState<string[]>(['姓名', '联系方式'])

  const allEvents = getMatchEvents(sport.key, city)
  const keywordTrim = keyword.trim().toLowerCase()
  const events = keywordTrim
    ? allEvents.filter(item => item.name.toLowerCase().includes(keywordTrim))
    : allEvents

  const openDetail = (id: string) =>
    Taro.navigateTo({ url: `/pages/plaza/event/index?id=${id}` })

  return (
    <View className='feed'>
      <View className='feed__section'>{city}{sport.name}赛事</View>

      {/* 发布赛事入口 */}
      <View className='matches__create' onClick={() => setCreateVisible(true)}>
        ＋ 发布赛事
      </View>
      {events.length === 0 && (
        <View className='feed__empty'>
          <Text className='feed__empty-icon'>🔍</Text>
          <Text className='feed__empty-text'>
            {keywordTrim ? `没有找到「${keyword}」相关赛事` : '还没有赛事'}
          </Text>
        </View>
      )}
      {events.map(item => (
        <View key={item.id} className='event' onClick={() => openDetail(item.id)}>
          <View className='event__head'>
            <Text className='event__name'>{item.name}</Text>
            <View className='event__head-right'>
              {item.creator === '我' && item.auditStatus === '审核中' && (
                <Text className='event__audit'>⏳ 审核中</Text>
              )}
              {item.creator === '我' && item.auditStatus === '已通过' && (
                <Text className='event__audit event__audit--ok'>✓ 已审核</Text>
              )}
              <Text className={`event__status ${STATUS_CLASS[item.status]}`}>{item.status}</Text>
            </View>
          </View>
          <View className='event__info'>🗓 {item.date}</View>
          <View className='event__info'>📍 {item.venue} · {item.format}</View>
          <View className='event__progress'>
            <View className='event__bar'>
              <View
                className='event__bar-inner'
                style={{ width: `${Math.round((item.signed / item.total) * 100)}%` }}
              />
            </View>
            <Text className='event__count'>{item.signed}/{item.total} 人</Text>
          </View>
          {item.joined && <Text className='event__joined'>✓ 我已报名</Text>}
        </View>
      ))}
      {!keywordTrim && <View className='feed__end'>没有更多赛事了（原型演示数据）</View>}

      {/* 发布赛事弹窗 */}
      {createVisible && (
        <View className='matches__modal' onClick={() => setCreateVisible(false)}>
          <View className='matches__panel' onClick={e => e.stopPropagation()}>
            <Text className='matches__title'>发布赛事</Text>
            <Text className='matches__sub'>提交后进入平台审核，通过后开放报名</Text>
            <Input
              className='matches__input'
              placeholder='赛事名称，如：秋季业余公开赛'
              maxlength={24}
              value={form.name}
              onInput={e => setForm({ ...form, name: e.detail.value })}
            />
            <Input
              className='matches__input'
              placeholder='时间，如：09-12 周六 09:00'
              maxlength={20}
              value={form.date}
              onInput={e => setForm({ ...form, date: e.detail.value })}
            />
            <Input
              className='matches__input'
              placeholder='地点，如：市体育中心'
              maxlength={20}
              value={form.venue}
              onInput={e => setForm({ ...form, venue: e.detail.value })}
            />
            <Input
              className='matches__input'
              placeholder='人数上限，如：32'
              type='number'
              maxlength={4}
              value={form.total}
              onInput={e => setForm({ ...form, total: e.detail.value })}
            />
            <Text className='matches__label'>报名需提交的资料（可多选）</Text>
            <View className='matches__chips'>
              {['姓名', '联系方式', '水平等级', '球龄', '证件号'].map(item => (
                <View
                  key={item}
                  className={`matches__chip ${materials.includes(item) ? 'is-active' : ''}`}
                  onClick={() =>
                    setMaterials(prev =>
                      prev.includes(item)
                        ? prev.filter(x => x !== item)
                        : [...prev, item]
                    )
                  }
                >
                  {item}
                </View>
              ))}
            </View>
            <View className='matches__actions'>
              <View className='matches__btn matches__btn--cancel' onClick={() => setCreateVisible(false)}>
                取消
              </View>
              <View
                className={`matches__btn matches__btn--ok ${form.name && form.date ? '' : 'is-disabled'}`}
                onClick={() => {
                  if (!form.name.trim() || !form.date.trim()) return
                  createEvent({
                    name: form.name.trim(),
                    date: form.date.trim(),
                    venue: form.venue.trim() || '待定',
                    total: Number(form.total) || 32,
                    materials
                  })
                  setCreateVisible(false)
                  setForm({ name: '', date: '', venue: '', total: '32' })
                  setMaterials(['姓名', '联系方式'])
                  Taro.showToast({ title: '已提交，等待平台审核', icon: 'none' })
                }}
              >
                提交审核
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
