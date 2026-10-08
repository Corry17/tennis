import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import { SPORTS } from '../../../constants/plaza'
import { getCircleById, toggleCircleJoin } from '../../../services/plazaFeed'
import type { Circle } from '../../../services/plazaFeed'
import { getSportKey } from '../../../utils/storage'
import '../detail.scss'
import './index.scss'
import NavBar from '../../../components/NavBar'

export default function CircleDetail() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const [circle, setCircle] = useState<Circle | undefined>(() =>
    getCircleById(sport.key, sport.name, id)
  )
  /** 圈内动态点赞状态：{ 帖子索引: 是否已赞 } */
  const [liked, setLiked] = useState<Record<number, boolean>>({})

  if (!circle) {
    return (
      <View className='detail-missing'>
        <Text>圈子不存在</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }

  const handleJoin = () => {
    const joined = toggleCircleJoin(circle.id)
    setCircle({ ...circle, joined })
    Taro.showToast({
      title: joined ? '已加入圈子' : '已退出圈子',
      icon: 'none'
    })
  }

  return (
    <View className='detail-page'>
      <NavBar title='圈子详情' />
      {/* 圈子头卡 */}
      <View className='cd__hero'>
        <View className='cd__icon'>{circle.emoji}</View>
        <Text className='cd__name'>{circle.name}</Text>
        <Text className='cd__stat'>
          {(circle.members / 1000).toFixed(1)}k 成员 · 今日 {circle.todayPosts} 帖
        </Text>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>圈子介绍</Text>
        <Text className='cd__detail'>{circle.detail}</Text>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>圈内动态</Text>
        {circle.posts.map((post, index) => (
          <View key={index} className='cd__post'>
            <View className='cd__post-head'>
              <Text className='cd__post-author'>{post.author}</Text>
              <Text className='cd__post-time'>{post.time}</Text>
            </View>
            <Text className='cd__post-content'>{post.content}</Text>
            <View className='cd__post-actions'>
              <Text
                className={`cd__post-like ${liked[index] ? 'is-liked' : ''}`}
                onClick={() =>
                  setLiked(prev => ({ ...prev, [index]: !prev[index] }))
                }
              >
                {liked[index] ? '❤️ 已赞' : '🤍 点赞'}
              </Text>
            </View>
          </View>
        ))}
      </View>

      {circle.joined ? (
        <View
          className='main-btn'
          onClick={() =>
            Taro.navigateTo({ url: `/pages/plaza/circle/home/index?id=${circle.id}` })
          }
        >
          进入圈子主页 ›
        </View>
      ) : (
        <View className='main-btn' onClick={handleJoin}>
          ＋ 加入圈子
        </View>
      )}
    </View>
  )
}