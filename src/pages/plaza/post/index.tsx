import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Button, Image, Text, Textarea, View } from '@tarojs/components'

import { DEFAULT_SPORT, SPORTS } from '../../../constants/plaza'
import { createPost, POST_TAGS } from '../../../services/plaza'
import { getCity, getSportKey } from '../../../utils/storage'
import './index.scss'
import NavBar from '../../../components/NavBar'

const CONTENT_MAX = 500
const IMAGE_MAX = 9

export default function PostCreate() {
  const [content, setContent] = useState('')
  const [images, setImages] = useState<string[]>([])
  const [tag, setTag] = useState(POST_TAGS[0])
  const [submitting, setSubmitting] = useState(false)

  // 发布归属的运动项目与城市，沿用广场当前选择
  const sportKey = getSportKey()
  const sport = SPORTS.find(item => item.key === sportKey) || DEFAULT_SPORT
  const city = getCity()

  const chooseImages = async () => {
    try {
      const res = await Taro.chooseImage({ count: IMAGE_MAX - images.length })
      setImages(prev => [...prev, ...res.tempFilePaths].slice(0, IMAGE_MAX))
    } catch {
      /* 用户取消选择 */
    }
  }

  const removeImage = (index: number) =>
    setImages(prev => prev.filter((_, i) => i !== index))

  const handleSubmit = async () => {
    const text = content.trim()
    if (!text) {
      Taro.showToast({ title: '请输入帖子内容', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      await createPost({ sport: sport.key, city, content: text, images, tag })
      Taro.showToast({ title: '发布成功', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 600)
    } catch (err) {
      console.error('[plaza] create post failed', err)
      Taro.showToast({ title: '发布失败，请重试', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <NavBar title='发布帖子' />
    <View className='post-create'>
      {/* 发布范围 */}
      <View className='post-create__scope'>
        发布到 <Text className='post-create__scope-strong'>{city} · {sport.name}广场</Text>
        （可在广场页切换运动和城市）
      </View>

      {/* 内容 */}
      <View className='post-create__card'>
        <Textarea
          className='post-create__textarea'
          placeholder='分享你的训练心得、约球需求或装备心得…'
          maxlength={CONTENT_MAX}
          value={content}
          onInput={e => setContent(e.detail.value)}
        />
        <Text className='post-create__counter'>{content.length}/{CONTENT_MAX}</Text>
      </View>

      {/* 图片 */}
      <View className='post-create__card'>
        <View className='post-create__label'>添加图片（最多 {IMAGE_MAX} 张）</View>
        <View className='post-create__images'>
          {images.map((img, index) => (
            <View key={img} className='post-create__image-wrap'>
              <Image className='post-create__image' src={img} mode='aspectFill' />
              <View className='post-create__image-remove' onClick={() => removeImage(index)}>×</View>
            </View>
          ))}
          {images.length < IMAGE_MAX && (
            <View className='post-create__image-add' onClick={chooseImages}>＋</View>
          )}
        </View>
      </View>

      {/* 话题标签 */}
      <View className='post-create__card'>
        <View className='post-create__label'>选择话题</View>
        <View className='post-create__tags'>
          {POST_TAGS.map(item => (
            <View
              key={item}
              className={`post-create__tag ${item === tag ? 'is-active' : ''}`}
              onClick={() => setTag(item)}
            >
              {item}
            </View>
          ))}
        </View>
      </View>

      <View className='post-create__footer'>
        <Button className='btn-primary' loading={submitting} onClick={handleSubmit}>
          发布
        </Button>
        <View className='post-create__tip'>
          请遵守社区规范，内容将经过安全审核后展示
        </View>
      </View>
    </View>
  </>
  )
}