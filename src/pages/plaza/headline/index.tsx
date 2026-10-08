import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import { SPORTS } from '../../../constants/plaza'
import { getHeadlineById } from '../../../services/plazaFeed'
import { getSportKey } from '../../../utils/storage'
import '../detail.scss'
import './index.scss'
import NavBar from '../../../components/NavBar'

/** 头条资讯详情：标题 / 来源 / 热度 / 摘要，正文跳原文链接（版权考虑） */
export default function HeadlineDetail() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const [headline] = useState(() =>
    getHeadlineById(sport.key, sport.name, sport.icon, id)
  )

  if (!headline) {
    return (
      <View className='detail-missing'>
        <Text>资讯不存在或已下线</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }



  return (
    <View className='detail-page'>
      <NavBar title='资讯详情' />
      {/* 标题区 */}
      <View className='hd__hero' style={{ background: headline.gradient }}>
        <Text className='hd__hero-emoji'>{headline.emoji}</Text>
        <Text className='hd__hero-title'>{headline.title}</Text>
      </View>

      <View className='dcard'>
        <View className='hd__meta'>
          <Text className='hd__source'>{headline.source}</Text>
          {headline.tag && <Text className='hd__tag'># {headline.tag}</Text>}
          <Text className='hd__heat'>🔥 {headline.hot || headline.comments}</Text>
        </View>
        <Text className='hd__summary'>{headline.summary}</Text>
        {(headline.fullText || '').split('\n').map((paragraph, idx) => (
          <Text key={idx} className='hd__body'>
            {paragraph}
          </Text>
        ))}
      </View>

      {headline.reactions && (
        <View className='dcard'>
          <Text className='dcard__title'>大家怎么看</Text>
          <View className='hd__reactions'>
            {headline.reactions.map(reaction => (
              <View key={reaction.emoji} className='hd__reaction'>
                <Text className='hd__reaction-emoji'>{reaction.emoji}</Text>
                <Text className='hd__reaction-count'>{reaction.count}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      <View className='hd__end'>— 全文完 —</View>
    </View>
  )
}