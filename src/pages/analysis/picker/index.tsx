import { useEffect, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Image, ScrollView, Text, View } from '@tarojs/components'

import { fetchFolders, fetchMedias } from '../../../services/media'
import type { MediaFolder, MediaItem } from '../../../types/media'
import { setDraft } from '../../../utils/analysisDraft'
import './index.scss'
import NavBar from '../../../components/NavBar'

/** 从素材库按文件夹挑选素材，选中后回到球技分析页 */
export default function AnalysisPicker() {
  const router = useRouter()
  /** type=video 时只列视频（比赛分析用） */
  const onlyType = router.params.type || ''

  const [folders, setFolders] = useState<MediaFolder[]>([])
  const [activeFolder, setActiveFolder] = useState('')
  const [medias, setMedias] = useState<MediaItem[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchFolders().then(list => {
      setFolders(list)
      const first = list.find(item => item.isDefault) || list[0]
      if (first) setActiveFolder(first.id)
    })
  }, [])

  useEffect(() => {
    if (!activeFolder) return
    setLoading(true)
    fetchMedias(activeFolder)
      .then(list =>
        setMedias(onlyType ? list.filter(item => item.type === onlyType) : list)
      )
      .finally(() => setLoading(false))
  }, [activeFolder, onlyType])

  const pick = (media: MediaItem) => {
    // 换素材要清掉上一次选的帧，否则时间点会对不上新视频
    setDraft({ media, frameTime: undefined, framePreview: undefined })
    Taro.navigateBack()
  }

  return (
    <>
      <NavBar title='选择素材' />
    <View className='picker'>
      {/* 文件夹横向切换 */}
      <ScrollView className='picker__tabs' scrollX showScrollbar={false}>
        <View className='picker__tabs-inner'>
          {folders.map(folder => (
            <View
              key={folder.id}
              className={`picker__tab ${folder.id === activeFolder ? 'is-active' : ''}`}
              onClick={() => setActiveFolder(folder.id)}
            >
              {folder.name}
              <Text className='picker__tab-count'>{folder.count}</Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {onlyType === 'video' && (
        <View className='picker__hint'>比赛分析只支持视频，已过滤照片</View>
      )}

      {loading ? (
        <View className='picker__empty'>加载中…</View>
      ) : medias.length === 0 ? (
        <View className='picker__empty'>
          <Text className='picker__empty-icon'>📂</Text>
          <Text className='picker__empty-text'>这个文件夹里没有可选素材</Text>
          <View
            className='picker__empty-btn'
            onClick={() =>
              Taro.navigateTo({
                url: `/pages/library/upload/index?folderId=${activeFolder}`
              })
            }
          >
            去上传
          </View>
        </View>
      ) : (
        <View className='picker__grid'>
          {medias.map(media => (
            <View key={media.id} className='picker__cell' onClick={() => pick(media)}>
              <View className='picker__cover'>
                {media.type === 'image' || media.cover ? (
                  <Image
                    className='picker__img'
                    src={media.cover || media.url}
                    mode='aspectFill'
                  />
                ) : (
                  <Text className='picker__icon'>🎬</Text>
                )}
                {media.type === 'video' && (
                  <Text className='picker__duration'>
                    {media.duration ? `${media.duration}s` : '视频'}
                  </Text>
                )}
              </View>
            </View>
          ))}
        </View>
      )}
    </View>
  </>
  )
}