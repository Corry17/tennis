import Taro from '@tarojs/taro'
import { Swiper, SwiperItem, Text, View } from '@tarojs/components'

import { Sport } from '../../../constants/plaza'
import { getHeadlines, getScoreCards } from '../../../services/plazaFeed'
import AppIcon from '../../../components/AppIcon'

interface Props {
  sport: Sport
  /** 全局搜索关键词（按资讯标题过滤） */
  keyword?: string
  /** 点击占位内容（比分卡） */
  onTapItem: () => void
}

/** 头条：Banner 轮播 + 赛事比分卡 + 资讯流（资讯可点进详情） */
export default function Headlines({ sport, keyword = '', onTapItem }: Props) {
  const scoreCards = getScoreCards(sport.key)
  const allHeadlines = getHeadlines(sport.key, sport.name, sport.icon)

  // 搜索过滤：资讯标题
  const keywordTrim = keyword.trim().toLowerCase()
  const headlines = keywordTrim
    ? allHeadlines.filter(item => item.title.toLowerCase().includes(keywordTrim))
    : allHeadlines

  const openHeadline = (id: string) =>
    Taro.navigateTo({ url: `/pages/plaza/headline/index?id=${id}` })

  const banners = allHeadlines.slice(0, 3)

  return (
    <View className='headlines'>
      {/* Banner 轮播：圆角卡片 */}
      <Swiper
        className='banner'
        circular
        autoplay
        interval={4000}
        indicatorDots
        indicatorColor='rgba(255,255,255,0.4)'
        indicatorActiveColor='#d5f000'
      >
        {banners.map(item => (
          <SwiperItem key={item.id}>
            <View className='banner__item' onClick={() => openHeadline(item.id)}>
              <View className='banner__meta'><AppIcon name='book' tone='white' size='sm' /><Text>示例资讯 · {item.source}</Text></View>
              <Text className='banner__title'>{item.title}</Text>
              <View className='banner__footer'><Text>阅读站内全文</Text><AppIcon name='chevron' tone='white' size='sm' /></View>
            </View>
          </SwiperItem>
        ))}
      </Swiper>

      {/* 赛事比分：单卡横排大比分 */}
      <View className='score'>
        {scoreCards.map(card => (
          <View key={card.id} className='score__card' onClick={onTapItem}>
            <View className='score__row'>
              <View className='score__team'>
                <Text className='score__icon'>{card.rows[0].icon}</Text>
                <Text className='score__name'>{card.rows[0].name}</Text>
              </View>
              <View className='score__middle'>
                <Text className='score__num'>
                  {card.rows[0].score} : {card.rows[1].score}
                </Text>
                <Text className='score__league'>{card.league}</Text>
                {card.highlight ? (
                  <Text className='score__badge'>📺 比赛集锦</Text>
                ) : (
                  <Text className='score__status'>{card.status}</Text>
                )}
              </View>
              <View className='score__team score__team--right'>
                <Text className='score__name'>{card.rows[1].name}</Text>
                <Text className='score__icon'>{card.rows[1].icon}</Text>
              </View>
            </View>
          </View>
        ))}
      </View>

      {/* 资讯流：圆角卡片，点击进详情 */}
      <View className='feed'>
        {headlines.length === 0 && keywordTrim && (
          <View className='feed__empty'>
            <Text className='feed__empty-icon'>🔍</Text>
            <Text className='feed__empty-text'>没有找到「{keyword}」相关资讯</Text>
          </View>
        )}
        {headlines.map(item => (
          <View key={item.id} className='news' onClick={() => openHeadline(item.id)}>
            <View className='news__main'>
              <View className='news__body'>
                <Text className='news__title'>{item.title}</Text>
                <View className='news__meta'>
                  {item.top && <Text className='news__top'>置顶</Text>}
                  {item.hot ? (
                    <Text className='news__hot'>热度 {item.hot}</Text>
                  ) : (
                    <Text className='news__comments'>{item.comments} 讨论</Text>
                  )}
                  {item.tag && <Text className='news__tag'># {item.tag}</Text>}
                </View>
              </View>
              <View className='news__thumb'><AppIcon name={item.tag === '教学' ? 'book' : 'ball'} size='lg' /></View>
            </View>

            {item.reactions && (
              <View className='news__reactions'>
                {item.reactions.map(reaction => (
                  <View key={reaction.emoji} className='news__reaction'>
                    <Text className='news__reaction-emoji'>{reaction.emoji}</Text>
                    <Text className='news__reaction-count'>{reaction.count}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        ))}
        <View className='feed__end'>没有更多内容了（原型演示数据）</View>
      </View>
    </View>
  )
}
