import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Image, Text, Video, View } from '@tarojs/components'

import { deleteMedia, fetchMedia } from '../../../services/media'
import { STATUS_TEXT } from '../../../types/media'
import type { MediaItem } from '../../../types/media'
import './index.scss'
import NavBar from '../../../components/NavBar'

/**
 * 素材详情：预览为主。
 * - 图片/视频只做查看（视频正常播放）
 * - 长按素材弹出菜单发起球技分析（动作分析 / 比赛分析）
 */
export default function LibraryMedia() {
  const router = useRouter()
  const mediaId = router.params.id || ''
  const [media, setMedia] = useState<MediaItem | undefined>()

  useDidShow(async () => setMedia(await fetchMedia(mediaId)))

  const goAnalysis = (kind: 'action' | 'match') => {
    Taro.navigateTo({
      url: `/pages/analysis/index?mediaId=${mediaId}&kind=${kind}`
    })
  }

  /** 长按素材：弹出分析菜单。视频只有动作分析和比赛分析，图片只有动作分析 */
  const handleLongPress = () => {
    if (!media) return
    const itemList =
      media.type === 'video'
        ? ['动作分析（选一帧标注）', '比赛分析（Good-Tennis）']
        : ['动作分析（标注这张图）']
    Taro.showActionSheet({
      itemList,
      success: res => {
        if (media.type === 'video') {
          goAnalysis(res.tapIndex === 0 ? 'action' : 'match')
        } else {
          goAnalysis('action')
        }
      },
      fail: () => undefined
    })
  }

  const handleDelete = () => {
    Taro.showModal({
      title: '删除素材',
      content: '删除后不可恢复，确定删除吗？',
      success: async res => {
        if (!res.confirm) return
        await deleteMedia(mediaId)
        Taro.showToast({ title: '已删除', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 600)
      }
    })
  }

  if (!media) {
    return <View className='media-detail__loading'>加载中…</View>
  }

  const sizeText = media.size
    ? `${(media.size / 1024 / 1024).toFixed(1)} MB`
    : ''

  return (
    <>
      <NavBar title='素材详情' />
    <View className='media-detail'>
      <View className='media-detail__preview'>
        {media.type === 'video' ? (
          // 视频要正常播放，controls 会吃掉长按；
          // 叠一个透明捕获层放在控件之外的区域接管长按
          <View className='media-detail__video-wrap'>
            <Video className='media-detail__video' src={media.url} controls />
            <View
              className='media-detail__longpress'
              onLongPress={handleLongPress}
            />
          </View>
        ) : (
          <Image
            className='media-detail__image'
            src={media.url}
            mode='widthFix'
            onClick={() => Taro.previewImage({ urls: [media.url] })}
            onLongPress={handleLongPress}
          />
        )}
      </View>

      {/* 长按提示 */}
      <View className='media-detail__hint' onClick={handleLongPress}>
        <Text className='media-detail__hint-icon'>🎯</Text>
        <Text className='media-detail__hint-text'>
          长按{media.type === 'video' ? '视频' : '照片'}发起球技分析
        </Text>
        <Text className='media-detail__hint-arrow'>›</Text>
      </View>

      {/* 基本信息 */}
      <View className='media-detail__card'>
        <View className='info-row'>
          <Text className='info-row__label'>类型</Text>
          <Text className='info-row__value'>
            {media.type === 'video' ? '视频' : '照片'}
          </Text>
        </View>
        {media.type === 'video' && media.duration > 0 && (
          <View className='info-row'>
            <Text className='info-row__label'>时长</Text>
            <Text className='info-row__value'>{media.duration} 秒</Text>
          </View>
        )}
        {sizeText && (
          <View className='info-row'>
            <Text className='info-row__label'>大小</Text>
            <Text className='info-row__value'>{sizeText}</Text>
          </View>
        )}
        <View className='info-row'>
          <Text className='info-row__label'>上传时间</Text>
          <Text className='info-row__value'>
            {new Date(media.createdAt).toLocaleString()}
          </Text>
        </View>
      </View>

      {/* 已有分析记录 */}
      {media.analyses.length > 0 && (
        <View className='media-detail__card'>
          <Text className='media-detail__label'>分析记录</Text>
          {media.analyses.map(item => (
            <View
              key={item.id}
              className='task-row'
              onClick={() =>
                Taro.navigateTo({ url: `/pages/analysis/report/index?id=${item.id}` })
              }
            >
              <Text className='task-row__kind'>
                {item.kind === 'action' ? '动作分析' : '比赛分析'}
              </Text>
              <Text className={`task-row__status is-${item.status}`}>
                {STATUS_TEXT[item.status]}
              </Text>
              <Text className='task-row__arrow'>›</Text>
            </View>
          ))}
        </View>
      )}

      <View className='media-detail__footer'>
        <Text className='media-detail__delete' onClick={handleDelete}>
          删除这个素材
        </Text>
      </View>
    </View>
  </>
  )
}