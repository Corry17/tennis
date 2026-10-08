import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { ScrollView, Text, View } from '@tarojs/components'

import { Sport } from '../../../constants/plaza'
import { getSquads, Squad } from '../../../services/plazaFeed'
import { matchesKeyword, squadUrl } from '../../../utils/plazaNavigation'

import './Squads.scss'

interface Props {
  sport: Sport
  city: string
  keyword?: string
  onCreateSquad: () => void
}

const KEY_SQUAD_ORDER = 'tennis_squad_avatar_order'

/** 读缓存的圆形头像顺序 */
function getStoredOrder(_squads: Squad[], allIds: string[]): string[] {
  const cached = Taro.getStorageSync(KEY_SQUAD_ORDER)
  if (Array.isArray(cached) && cached.length) {
    // 只保留仍存在的 squad id，新增的追加到末尾
    const existing = cached.filter((id: string) => allIds.includes(id))
    const newIds = allIds.filter((id: string) => !existing.includes(id))
    return [...existing, ...newIds]
  }
  return allIds
}

function saveOrder(ids: string[]) {
  Taro.setStorageSync(KEY_SQUAD_ORDER, ids)
}

/** 小队：圆形头像横条 + 过滤列表（搜索用广场顶部搜索框） */
export default function Squads({ sport, city, keyword = '', onCreateSquad }: Props) {
  const [, rerender] = useState(0)
  useDidShow(() => rerender(v => v + 1))
  const [reordering, setReordering] = useState(false)
  const [order, setOrder] = useState<string[]>([])

  const all = getSquads(sport.key, sport.name, city)

  // 按分组排序：我创建的 → 我管理的 → 我加入的 → 其他
  const grouped = [...all].sort((a, b) => {
    const ga = a.mine ? 0 : a.managed ? 1 : a.member ? 2 : a.applied ? 3 : 4
    const gb = b.mine ? 0 : b.managed ? 1 : b.member ? 2 : b.applied ? 3 : 4
    if (ga !== gb) return ga - gb
    return 0
  })

  const allIds = grouped.map(item => item.id)
  const orderedIds = getStoredOrder(grouped, allIds)
  // 按缓存顺序重排
  const ordered = orderedIds
    .map(id => grouped.find(item => item.id === id)!)
    .filter(Boolean)

  const filtered = ordered.filter(item => matchesKeyword(keyword, [item.name, item.code]))

  const openDetail = (id: string) => {
    // 点击时重读成员状态，避免模拟审批期间的旧卡片仍停留在申请态。
    const item = getSquads(sport.key, sport.name, city).find(s => s.id === id)
    if (item) Taro.navigateTo({ url: squadUrl(item) })
  }


  const handleAvatarTap = (id: string) => {
    if (reordering) {
      const newOrder = [id, ...order.filter(item => item !== id)]
      setOrder(newOrder)
      saveOrder(newOrder)
      setReordering(false)
      Taro.showToast({ title: '排序已更新', icon: 'success' })
      return
    }
    openDetail(id)
  }

  /** 分组标题 */
  const groupLabel = (item: Squad): string => {
    if (item.mine) return '我创建的'
    if (item.managed) return '我管理的'
    if (item.member) return '我加入的'
    if (item.applied) return '申请中'
    return ''
  }

  // 收集分组
  const groups: { label: string; items: Squad[] }[] = []
  let lastGroup = ''
  for (const item of ordered) {
    if (!matchesKeyword(keyword, [item.name, item.code])) continue
    const label = groupLabel(item)
    if (label !== lastGroup || groups.length === 0) {
      groups.push({ label, items: [item] })
      lastGroup = label
    } else {
      groups[groups.length - 1].items.push(item)
    }
  }

  const hasMySquads = ordered.some(item => item.mine || item.managed || item.applied)

  return (
    <View className='feed'>
      {/* 圆形头像横条：融入淡绿底色，贴边无缝 */}
      <View className='squads__avatar-box'>
        <ScrollView className='squads__avatars' scrollX showScrollbar={false} scrollWithAnimation>
          <View className='squads__avatars-inner'>
            {groups.map(group => (
              <View key={group.label} className='squads__group'>
                {group.items.map(item => (
                  <View
                    key={item.id}
                    className={`squads__avatar-wrap ${reordering ? 'is-reorder' : ''}`}
                    onLongPress={() => { setOrder(orderedIds); setReordering(true); Taro.showToast({ title: '点击要置顶的小队', icon: 'none' }) }}
                    onClick={() => handleAvatarTap(item.id)}
                  >
                    <View className='squads__avatar-circle'>
                      <Text className='squads__avatar-emoji'>{item.emoji}</Text>
                    </View>
                    <Text className='squads__avatar-name'>{item.name.slice(0, 4)}</Text>
                  </View>
                ))}
                {group.label && (
                  <View className='squads__group-label'>{group.label}</View>
                )}
              </View>
            ))}
            {!hasMySquads && (
              <View className='squads__avatar-wrap' onClick={onCreateSquad}>
                <View className='squads__avatar-circle squads__avatar-circle--add'>＋</View>
                <Text className='squads__avatar-name'>创建</Text>
              </View>
            )}
          </View>
        </ScrollView>
      </View>

      <View className='feed__section'>
        {`${city}附近的小队`}
      </View>

      {filtered.length === 0 ? (
        <View className='feed__empty'>
          <Text className='feed__empty-icon'>🔍</Text>
          <Text className='feed__empty-text'>没有找到匹配的小队</Text>
        </View>
      ) : (
        filtered.map(item => (
          <View key={item.id} className='squad' onClick={() => openDetail(item.id)}>
            <View className='squad__icon'>{item.emoji}</View>
            <View className='squad__body'>
              <View className='squad__title-row'>
                <Text className='squad__name'>{item.name}</Text>
                {item.visibility === 'private' && (
                  <Text className='squad__badge squad__badge--private'>🔒 私密</Text>
                )}
                {item.recruiting && <Text className='squad__badge'>招募中</Text>}
                {item.mine && <Text className='squad__badge squad__badge--mine'>创建的</Text>}
                {item.managed && !item.mine && (
                  <Text className='squad__badge squad__badge--admin'>管理的</Text>
                )}
                {(item.applied || item.member) && !item.mine && !item.managed && (
                  <Text className='squad__badge'>{item.member ? '已入队' : '申请中'}</Text>
                )}
              </View>
              <Text className='squad__desc'>
                {item.code} · {item.district} · {item.members} 名队员
              </Text>
              <Text className='squad__level'>水平要求：{item.level}</Text>
            </View>
            <Text className='squad__arrow'>›</Text>
          </View>
        ))
      )}

      <View className='squad__create' onClick={onCreateSquad}>
        ＋ 创建我的{sport.name}小队
      </View>
      <View className='feed__end'>没有更多小队了</View>
    </View>
  )
}