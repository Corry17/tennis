import Taro from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import { Sport } from '../../../constants/plaza'
import { getCircles } from '../../../services/plazaFeed'
import { circleUrl, matchesKeyword } from '../../../utils/plazaNavigation'

interface Props {
  sport: Sport
  keyword?: string
}

/** 圈子：兴趣圈列表，点卡片进详情（详情里可加入/退出） */
export default function Circles({ sport, keyword = '' }: Props) {
  const circles = getCircles(sport.key, sport.name).filter(item => matchesKeyword(keyword, [item.name, item.desc]))

  const openCircle = (item: ReturnType<typeof getCircles>[number]) =>
    Taro.navigateTo({ url: circleUrl(item) })

  return (
    <View className='feed'>
      <View className='feed__section'>我加入的</View>
      {circles.filter(item => item.joined).map(item => (
        <CircleRow key={item.id} item={item} onTap={() => openCircle(item)} />
      ))}

      <View className='feed__section'>推荐圈子</View>
      {circles.filter(item => !item.joined).map(item => (
        <CircleRow key={item.id} item={item} onTap={() => openCircle(item)} />
      ))}
      {circles.length === 0 && <View className='feed__empty'>没有找到匹配的圈子，试试其他关键词。</View>}
      <View className='feed__end'>没有更多圈子了（原型演示数据）</View>
    </View>
  )
}

function CircleRow({
  item,
  onTap
}: {
  item: ReturnType<typeof getCircles>[number]
  onTap: () => void
}) {
  return (
    <View className='circle' onClick={onTap}>
      <View className='circle__icon'>{item.emoji}</View>
      <View className='circle__body'>
        <Text className='circle__name'>{item.name}</Text>
        <Text className='circle__desc'>{item.desc}</Text>
        <Text className='circle__stat'>
          {(item.members / 1000).toFixed(1)}k 成员 · 今日 {item.todayPosts} 帖
        </Text>
      </View>
      <Text className={`circle__btn ${item.joined ? 'is-joined' : ''}`}>
        {item.joined ? '已加入' : '＋ 加入'}
      </Text>
    </View>
  )
}
