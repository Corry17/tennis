import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'

import PromptModal from '../../../components/PromptModal'
import {
  deleteFolder,
  fetchFolders,
  fetchMedias,
  renameFolder
} from '../../../services/media'
import type { MediaFolder, MediaItem } from '../../../types/media'
import './index.scss'
import NavBar from '../../../components/NavBar'

export default function GrowthFolder() {
  const router = useRouter()
  const folderId = router.params.id || ''

  const [folder, setFolder] = useState<MediaFolder | undefined>()
  const [medias, setMedias] = useState<MediaItem[]>([])
  const [loading, setLoading] = useState(true)
  const [renaming, setRenaming] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const [folders, items] = await Promise.all([
        fetchFolders(),
        fetchMedias(folderId)
      ])
      const current = folders.find(item => item.id === folderId)
      setFolder(current)
      setMedias(items)
      if (current) {
        Taro.setNavigationBarTitle({ title: current.name })
      }
    } finally {
      setLoading(false)
    }
  }

  useDidShow(load)

  const submitRename = async (name: string) => {
    if (!name) {
      Taro.showToast({ title: '请输入文件夹名称', icon: 'none' })
      return
    }
    try {
      await renameFolder(folderId, name)
      setRenaming(false)
      Taro.showToast({ title: '已重命名', icon: 'success' })
      load()
    } catch (err) {
      Taro.showToast({ title: (err as Error).message, icon: 'none' })
    }
  }

  const handleDelete = () => {
    Taro.showModal({
      title: '删除文件夹',
      content: '文件夹内的素材会移回「网球高手」，不会被删除。确定删除吗？',
      success: async res => {
        if (!res.confirm) return
        try {
          await deleteFolder(folderId)
          Taro.showToast({ title: '已删除', icon: 'success' })
          setTimeout(() => Taro.navigateBack(), 600)
        } catch (err) {
          Taro.showToast({ title: (err as Error).message, icon: 'none' })
        }
      }
    })
  }

  const formatDuration = (seconds: number) => {
    if (!seconds) return ''
    const m = Math.floor(seconds / 60)
    const s = seconds % 60
    return `${m}:${String(s).padStart(2, '0')}`
  }

  return (
    <>
      <NavBar title='文件夹' />
    <View className='folder-page'>
      {/* 文件夹操作栏 */}
      <View className='folder-page__bar'>
        <Text className='folder-page__count'>{medias.length} 个文件</Text>
        {folder && !folder.isDefault && (
          <View className='folder-page__ops'>
            <Text className='folder-page__op' onClick={() => setRenaming(true)}>
              重命名
            </Text>
            <Text className='folder-page__op folder-page__op--danger' onClick={handleDelete}>
              删除
            </Text>
          </View>
        )}
      </View>

      {loading ? (
        <View className='folder-page__empty'>加载中…</View>
      ) : medias.length === 0 ? (
        <View className='folder-page__empty'>
          <Text className='folder-page__empty-icon'>📂</Text>
          <Text className='folder-page__empty-text'>这个文件夹还是空的，点右上角「上传」加入第一条打球素材</Text>
        </View>
      ) : (
        <View className='media-grid'>
          {medias.map(media => (
            <View
              key={media.id}
              className='media-cell'
              onClick={() =>
                Taro.navigateTo({ url: `/pages/library/media/index?id=${media.id}` })
              }
            >
              <View className='media-cell__cover'>
                {media.type === 'image' ? (
                  <Image className='media-cell__img' src={media.url} mode='aspectFill' />
                ) : media.cover ? (
                  <Image className='media-cell__img' src={media.cover} mode='aspectFill' />
                ) : (
                  <Text className='media-cell__icon'>🎬</Text>
                )}

                {media.type === 'video' && (
                  <Text className='media-cell__duration'>
                    {formatDuration(media.duration) || '视频'}
                  </Text>
                )}
                {media.analyses.length > 0 && (
                  <Text className='media-cell__ai'>AI {media.analyses.length}</Text>
                )}
              </View>
            </View>
          ))}
        </View>
      )}

      {/* 上传浮钮：默认上传到当前文件夹 */}
      <View
        className='folder-page__fab'
        onClick={() =>
          Taro.navigateTo({ url: `/pages/library/upload/index?folderId=${folderId}` })
        }
      >
        ＋
      </View>

      <PromptModal
        visible={renaming}
        title='重命名文件夹'
        defaultValue={folder?.name}
        onCancel={() => setRenaming(false)}
        onConfirm={submitRename}
      />
    </View>
  </>
  )
}