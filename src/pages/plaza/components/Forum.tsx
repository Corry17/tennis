import Taro from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'

import { Sport } from '../../../constants/plaza'
import { Post } from '../../../services/plaza'
import { isLoggedIn } from '../../../utils/storage'

interface Props {
  sport: Sport
  city: string
  posts: Post[]
  loading: boolean
  /** 全局搜索关键词（按帖子内容/作者过滤） */
  keyword?: string
  onLike: (id: string) => void
}

/** 论坛：用户帖子流（点赞 / 进详情 / 发帖） */
export default function Forum({ sport, city, posts, loading, keyword = '', onLike }: Props) {
  const keywordTrim = keyword.trim().toLowerCase()
  const visiblePosts = keywordTrim
    ? posts.filter(
        item =>
          item.content.toLowerCase().includes(keywordTrim) ||
          item.author.toLowerCase().includes(keywordTrim)
      )
    : posts
  const openDetail = (id: string) =>
    Taro.navigateTo({ url: `/pages/plaza/detail/index?id=${id}` })

  if (loading) return <View className='feed__end'>加载中…</View>

  if (posts.length === 0) {
    return (
      <View className='feed'>
        <View className='feed__empty'>
          <Text className='feed__empty-icon'>🍃</Text>
          <Text className='feed__empty-text'>
            {city}的{sport.name}论坛还没有帖子，点右下角发第一条吧
          </Text>
        </View>
      </View>
    )
  }

  if (keywordTrim && visiblePosts.length === 0) {
    return (
      <View className='feed'>
        <View className='feed__empty'>
          <Text className='feed__empty-icon'>🔍</Text>
          <Text className='feed__empty-text'>没有找到「{keyword}」相关帖子</Text>
        </View>
      </View>
    )
  }

  return (
    <View className='feed'>
      {/* 未登录提示条 */}
      {!isLoggedIn() && (
        <View
          className='forum__login-hint'
          onClick={() => {
            Taro.showToast({ title: '登录后可参与讨论', icon: 'none' })
            setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600)
          }}
        >
          <Text className='forum__login-text'>登录后可以发帖、评论和点赞</Text>
          <Text className='forum__login-action'>去登录 ›</Text>
        </View>
      )}

      {visiblePosts.map(post => (
        <View key={post.id} className='post' onClick={() => openDetail(post.id)}>
          <View className='post__head'>
            <View className='post__avatar'>{post.author.slice(0, 1)}</View>
            <View className='post__meta'>
              <Text className='post__author'>{post.author}</Text>
              <Text className='post__sub'>{post.level} · {post.time}</Text>
            </View>
            <Text className='post__tag'>{post.tag}</Text>
          </View>
          <View className='post__content'>{post.content}</View>
          {post.images.length > 0 && (
            <View className='post__images'>
              {post.images.slice(0, 3).map(img => (
                <Image key={img} className='post__image' src={img} mode='aspectFill' />
              ))}
            </View>
          )}
          <View className='post__actions'>
            <Text
              className={`post__action ${post.liked ? 'is-liked' : ''}`}
              onClick={e => {
                e.stopPropagation()
                onLike(post.id)
              }}
            >
              {post.liked ? '❤️' : '🤍'} {post.likes}
            </Text>
            <Text className='post__action'>💬 {post.comments.length}</Text>
            <Text className='post__action'>↗</Text>
          </View>
        </View>
      ))}
      <View className='feed__end'>没有更多内容了</View>
    </View>
  )
}