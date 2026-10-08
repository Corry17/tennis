import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'

import { deletePost, getMyPosts, Post } from '../../../services/plaza'
import './index.scss'
import NavBar from '../../../components/NavBar'

export default function MyPosts() {
  const [posts, setPosts] = useState<Post[]>([])

  useDidShow(() => setPosts(getMyPosts()))

  const handleDelete = (id: string) => {
    Taro.showModal({
      title: '删除帖子',
      content: '删除后不可恢复，确定删除吗？',
      success: res => {
        if (res.confirm) {
          deletePost(id)
          setPosts(getMyPosts())
          Taro.showToast({ title: '已删除', icon: 'success' })
        }
      }
    })
  }

  if (posts.length === 0) {
    return (
      <View className='my-posts__empty'>
        <Text className='my-posts__empty-icon'>📝</Text>
        <Text className='my-posts__empty-text'>还没有发布过帖子</Text>
        <View
          className='my-posts__empty-btn'
          onClick={() => Taro.navigateTo({ url: '/pages/plaza/post/index' })}
        >
          去广场发帖
        </View>
      </View>
    )
  }

  return (
    <View className='my-posts'>
      <NavBar title='我的帖子' />
      {posts.map(post => (
        <View
          key={post.id}
          className='my-post'
          onClick={() => Taro.navigateTo({ url: `/pages/plaza/detail/index?id=${post.id}` })}
        >
          <View className='my-post__head'>
            <Text className='my-post__tag'>{post.tag}</Text>
            <Text className='my-post__time'>{post.time}</Text>
            <Text
              className='my-post__delete'
              onClick={e => {
                e.stopPropagation()
                handleDelete(post.id)
              }}
            >
              删除
            </Text>
          </View>
          <View className='my-post__content'>{post.content}</View>
          {post.images.length > 0 && (
            <View className='my-post__images'>
              {post.images.slice(0, 3).map(img => (
                <Image key={img} className='my-post__image' src={img} mode='aspectFill' />
              ))}
            </View>
          )}
          <View className='my-post__footer'>
            <Text className='my-post__stat'>❤️ {post.likes}</Text>
            <Text className='my-post__stat'>💬 {post.comments.length}</Text>
            <Text className='my-post__scope'>{post.city} · {post.sport}</Text>
          </View>
        </View>
      ))}
    </View>
  )
}