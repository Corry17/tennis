import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import { SPORTS } from '../../../../constants/plaza'
import { getCircleById, toggleCircleJoin } from '../../../../services/plazaFeed'
import { getSportKey } from '../../../../utils/storage'
import NavBar from '../../../../components/NavBar'
import './index.scss'

const MEMBER_NAMES = ['我', '圈主小陈', '林小球', 'Ace 王', '跑动永动机', '新手小王', '热心老张', '理疗师李姐']
const FEED_POSTS = [
  { author: '圈主小陈', content: '周末约了南山场的训练赛，大家有空来观战！欢迎新朋友～', likes: 8 },
  { author: 'Ace 王', content: '今天试了新买的球拍，手感超级好，推荐给大家', likes: 5 },
  { author: '新手小王', content: '第一次参加活动，大家都很友好，学到了很多！', likes: 3 }
]

export default function CircleHome() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const circle = getCircleById(sport.key, sport.name, id)
  const [tab, setTab] = useState('动态')
  const [liked, setLiked] = useState<Record<number, boolean>>({})

  if (!circle) {
    return (
      <View className='detail-missing'>
        <Text>圈子不存在</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>返回</View>
      </View>
    )
  }

  const handleExit = () => {
    Taro.showModal({
      title: '退出圈子',
      content: '退出后不再接收该圈子动态，确定退出吗？',
      success: res => {
        if (!res.confirm) return
        toggleCircleJoin(circle.id)
        Taro.showToast({ title: '已退出圈子', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 600)
      }
    })
  }

  return (
    <View className='ch-page'>
      <NavBar title={circle.name} />

      {/* 头卡 */}
      <View className='ch-hero'>
        <View className='ch-hero__cover'>{circle.emoji}</View>
        <Text className='ch-hero__name'>{circle.name}</Text>
        <Text className='ch-hero__desc'>{circle.desc || '交流球技，一起进步'}</Text>

        <View className='ch-hero__stats'>
          <View className='ch-stat'><Text className='ch-stat__num'>{circle.members || 86}</Text><Text className='ch-stat__label'>成员</Text></View>
          <View className='ch-hero__divider' />
          <View className='ch-stat'><Text className='ch-stat__num'>{circle.todayPosts || 15}</Text><Text className='ch-stat__label'>今日动态</Text></View>
          <View className='ch-hero__divider' />
          <View className='ch-stat'><Text className='ch-stat__num'>12</Text><Text className='ch-stat__label'>精华帖</Text></View>
        </View>
      </View>

      {/* 二级 tab */}
      <View className='ch-tabs'>
        {['动态', '成员'].map(item => (
          <View key={item} className={`ch-tab ${item === tab ? 'is-active' : ''}`} onClick={() => setTab(item)}>
            {item}
          </View>
        ))}
      </View>

      {/* 动态 */}
      {tab === '动态' && (
        <View className='ch-feed'>
          {FEED_POSTS.map((post, idx) => (
            <View key={idx} className='ch-post'>
              <View className='ch-post__head'>
                <View className='ch-post__avatar'>{post.author.slice(0, 1)}</View>
                <View className='ch-post__meta'>
                  <Text className='ch-post__author'>{post.author}</Text>
                  <Text className='ch-post__time'>1 小时前</Text>
                </View>
                <Text className='ch-post__follow'>关注</Text>
              </View>
              <Text className='ch-post__content'>{post.content}</Text>
              <View className='ch-post__bar'>
                <Text className={`ch-post__like ${liked[idx] ? 'is-on' : ''}`} onClick={() => setLiked(prev => ({ ...prev, [idx]: !prev[idx] }))}>
                  {liked[idx] ? '❤️' : '🤍'} {post.likes + (liked[idx] ? 1 : 0)}
                </Text>
                <Text className='ch-post__action'>💬 回复</Text>
                <Text className='ch-post__action'>↗ 分享</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* 成员 */}
      {tab === '成员' && (
        <View className='ch-members'>
          {MEMBER_NAMES.map((name, idx) => (
            <View key={name} className='ch-member'>
              <View className='ch-member__av' style={{ background: ['#14532d','#b45309','#1d4ed8','#7c3aed','#0e7490','#be123c','#15803d','#b91c1c'][idx] }}>
                <Text className='ch-member__letter'>{name.slice(0, 1)}</Text>
              </View>
              <Text className='ch-member__name'>{name}</Text>
              {name === '我' && <Text className='ch-member__tag'>我</Text>}
              {name === '圈主小陈' && <Text className='ch-member__tag'>圈主</Text>}
            </View>
          ))}
        </View>
      )}

      <View className='ch-exit' onClick={handleExit}>
        退出圈子
      </View>
    </View>
  )
}