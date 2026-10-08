import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Image, Input, Text, View } from '@tarojs/components'

import {
  addComment,
  deletePost,
  getPost,
  Post,
  toggleLike
} from '../../../services/plaza'
import { isLoggedIn } from '../../../utils/storage'
import './index.scss'
import NavBar from '../../../components/NavBar'

export default function PostDetail() {
  const router = useRouter()
  const id = router.params.id || ''
  const [post, setPost] = useState<Post | undefined>(() => getPost(id))
  const [comment, setComment] = useState('')
  const [showInput, setShowInput] = useState(false)
  const logged = isLoggedIn()

  const requireLogin = (msg: string) => {
    if (!logged) {
      Taro.showToast({ title: msg, icon: 'none' })
      setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600)
      return false
    }
    return true
  }

  const handleLike = () => {
    if (!requireLogin('登录后可点赞')) return
    const updated = toggleLike(id)
    if (updated) setPost({ ...updated })
  }

  const handleComment = () => {
    if (!requireLogin('登录后可评论')) return
    const content = comment.trim()
    if (!content) {
      Taro.showToast({ title: '请输入评论内容', icon: 'none' })
      return
    }
    const updated = addComment(id, content)
    if (updated) {
      setPost({ ...updated })
      setComment('')
      setShowInput(false)
      Taro.showToast({ title: '评论成功', icon: 'success' })
    }
  }

  const handleDelete = () => {
    Taro.showModal({
      title: '删除帖子',
      content: '删除后不可恢复，确定删除吗？',
      success: res => {
        if (res.confirm) {
          deletePost(id)
          Taro.navigateBack()
        }
      }
    })
  }

  const openCommentInput = () => {
    if (!requireLogin('登录后可评论')) return
    setShowInput(true)
  }

  if (!post) {
    return (
      <View className='detail__missing'>
        <Text className='detail__missing-text'>帖子不存在或已被删除</Text>
        <Button className='btn-primary' onClick={() => Taro.navigateBack()}>返回</Button>
      </View>
    )
  }

  // 取第一条评论作为"精彩评论"
  const featuredComment = post.comments[0]

  return (
    <View className='detail'>
      <NavBar title='帖子详情' />
      {/* 作者信息 */}
      <View className='detail__card'>
        <View className='detail__head'>
          <View className='detail__avatar'>{post.author.slice(0, 1)}</View>
          <View className='detail__meta'>
            <Text className='detail__author'>{post.author}</Text>
            <Text className='detail__sub'>{post.level} · {post.time}</Text>
          </View>
          {post.mine ? (
            <Text className='detail__delete' onClick={handleDelete}>删除</Text>
          ) : (
            <Text className='detail__tag'>{post.tag}</Text>
          )}
        </View>

        <View className='detail__content'>{post.content}</View>

        {post.images.length > 0 && (
          <View className='detail__images'>
            {post.images.map(img => (
              <Image
                key={img}
                className='detail__image'
                src={img}
                mode='aspectFill'
                onClick={() => Taro.previewImage({ current: img, urls: post.images })}
              />
            ))}
          </View>
        )}

        {post.mine && <Text className='detail__tag detail__tag--inline'>{post.tag}</Text>}

        {/* 互动数据 */}
        <View className='detail__stats'>
          <Text className='detail__stat'>阅读 233</Text>
          <Text className='detail__stat'>👍 {post.likes}</Text>
          <Text className='detail__stat'>💬 {post.comments.length}</Text>
        </View>
      </View>

      {/* 精彩评论 */}
      <View className='detail__card'>
        <View className='detail__section-tabs'>
          <Text className='detail__section-tab is-active'>精彩评论</Text>
          <Text className='detail__section-tab'>全部评论 {post.comments.length}</Text>
        </View>
        {featuredComment ? (
          <View className='comment'>
            <View className='comment__avatar'>{featuredComment.author.slice(0, 1)}</View>
            <View className='comment__body'>
              <View className='comment__head'>
                <Text className='comment__author'>{featuredComment.author}</Text>
                <Text className='comment__time'>{featuredComment.time}</Text>
              </View>
              <View className='comment__content'>{featuredComment.content}</View>
              <View className='comment__actions'>
                <Text className='comment__action'>👍 0</Text>
                <Text className='comment__action'>💬 回复</Text>
              </View>
            </View>
          </View>
        ) : (
          <View className='detail__empty'>还没有评论，来说两句吧</View>
        )}
      </View>

      {/* 全部评论 */}
      <View className='detail__card'>
        <View className='detail__section-title'>全部评论</View>
        {post.comments.length === 0 ? (
          <View className='detail__empty'>还没有评论</View>
        ) : (
          post.comments.slice(0).map(item => (
            <View key={item.id} className='comment'>
              <View className='comment__avatar'>{item.author.slice(0, 1)}</View>
              <View className='comment__body'>
                <View className='comment__head'>
                  <Text className='comment__author'>{item.author}</Text>
                  <Text className='comment__time'>{item.time}</Text>
                </View>
                <View className='comment__content'>{item.content}</View>
                <View className='comment__actions'>
                  <Text className='comment__action'>👍 0</Text>
                  <Text className='comment__action'>💬 回复</Text>
                </View>
              </View>
            </View>
          ))
        )}
      </View>

      {/* 底部操作栏：参考懂球帝风格 */}
      <View className='detail__bar'>
        {logged ? (
          <>
            <View className='detail__bar-input' onClick={openCommentInput}>
              <Text>✍️ 写评论…</Text>
            </View>
            <View className='detail__bar-icons'>
              <Text className='detail__bar-icon' onClick={() => {}}>
                💬 {post.comments.length}
              </Text>
              <Text
                className={`detail__bar-icon ${post.liked ? 'is-liked' : ''}`}
                onClick={handleLike}
              >
                {post.liked ? '❤️' : '🤍'} {post.likes}
              </Text>
              <Text className='detail__bar-icon' onClick={() => Taro.showToast({ title: '分享功能开发中', icon: 'none' })}>
                ↗
              </Text>
            </View>
          </>
        ) : (
          <View className='detail__bar-login' onClick={() => {
            Taro.showToast({ title: '登录后可参与讨论', icon: 'none' })
            setTimeout(() => Taro.navigateTo({ url: '/pages/login/index' }), 600)
          }}>
            <Text>登录后参与讨论</Text>
            <Text className='detail__bar-login-arrow'>›</Text>
          </View>
        )}
      </View>

      {/* 评论输入弹层 */}
      {showInput && (
        <View className='detail__input-overlay' onClick={() => setShowInput(false)}>
          <View className='detail__input-box' onClick={e => e.stopPropagation()}>
            <Text className='detail__input-title'>写评论</Text>
            <Input
              className='detail__input-field'
              placeholder='说说你的想法…'
              value={comment}
              focus
              maxlength={200}
              onInput={e => setComment(e.detail.value)}
            />
            <View className='detail__input-actions'>
              <Text className='detail__input-cancel' onClick={() => setShowInput(false)}>取消</Text>
              <View
                className={`detail__input-submit ${comment.trim() ? '' : 'is-disabled'}`}
                onClick={handleComment}
              >
                发送
              </View>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
