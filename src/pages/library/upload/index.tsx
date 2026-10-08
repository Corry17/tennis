import { useEffect, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Image, Progress, Text, View } from '@tarojs/components'

import PromptModal from '../../../components/PromptModal'
import { createFolder, fetchFolders, uploadMedia } from '../../../services/media'
import type { MediaFolder, MediaType } from '../../../types/media'
import './index.scss'
import NavBar from '../../../components/NavBar'

interface Picked {
  path: string
  type: MediaType
  duration?: number
  size?: number
}

export default function GrowthUpload() {
  const router = useRouter()
  const presetFolderId = router.params.folderId || ''

  const [folders, setFolders] = useState<MediaFolder[]>([])
  const [folderId, setFolderId] = useState(presetFolderId)
  const [picked, setPicked] = useState<Picked | null>(null)
  const [uploading, setUploading] = useState(false)
  const [percent, setPercent] = useState(0)
  const [promptVisible, setPromptVisible] = useState(false)

  useEffect(() => {
    fetchFolders().then(list => {
      setFolders(list)
      // 未指定文件夹时默认选中「网球高手」
      if (!presetFolderId) {
        const fallback = list.find(item => item.isDefault) || list[0]
        if (fallback) setFolderId(fallback.id)
      }
    })
  }, [presetFolderId])

  const pickVideo = async () => {
    try {
      const res = await Taro.chooseVideo({ sourceType: ['album', 'camera'] })
      setPicked({
        path: res.tempFilePath,
        type: 'video',
        duration: Math.round(res.duration || 0),
        size: res.size
      })
    } catch {
      /* 用户取消 */
    }
  }

  const pickImage = async () => {
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['original'] })
      setPicked({ path: res.tempFilePaths[0], type: 'image' })
    } catch {
      /* 用户取消 */
    }
  }

  const submitFolder = async (name: string) => {
    if (!name) {
      Taro.showToast({ title: '请输入文件夹名称', icon: 'none' })
      return
    }
    try {
      const folder = await createFolder(name)
      setPromptVisible(false)
      setFolders(await fetchFolders())
      setFolderId(folder.id)
      Taro.showToast({ title: '已创建并选中', icon: 'success' })
    } catch (err) {
      Taro.showToast({ title: (err as Error).message, icon: 'none' })
    }
  }

  const handleUpload = async () => {
    if (!picked) {
      Taro.showToast({ title: '请先选择视频或照片', icon: 'none' })
      return
    }
    setUploading(true)
    setPercent(0)
    try {
      const media = await uploadMedia({
        filePath: picked.path,
        type: picked.type,
        folderId: folderId || undefined,
        duration: picked.duration,
        size: picked.size,
        onProgress: setPercent
      })
      Taro.showToast({ title: '上传成功', icon: 'success' })
      // 直接进媒体详情，方便立刻发起 AI 分析
      setTimeout(
        () => Taro.redirectTo({ url: `/pages/library/media/index?id=${media.id}` }),
        600
      )
    } catch (err) {
      console.error('[upload] failed', err)
      Taro.showToast({ title: (err as Error).message || '上传失败', icon: 'none' })
    } finally {
      setUploading(false)
    }
  }

  const currentFolder = folders.find(item => item.id === folderId)

  return (
    <>
      <NavBar title='上传素材' />
    <View className='upload'>
      {/* 选择素材 */}
      <View className='upload__card'>
        <View className='upload__label'>选择素材</View>
        {picked ? (
          <View className='upload__preview'>
            {picked.type === 'image' ? (
              <Image className='upload__preview-img' src={picked.path} mode='aspectFill' />
            ) : (
              <View className='upload__preview-video'>
                <Text className='upload__preview-icon'>🎬</Text>
                <Text className='upload__preview-text'>
                  视频已选择{picked.duration ? ` · ${picked.duration}s` : ''}
                </Text>
              </View>
            )}
            <Text className='upload__rechoose' onClick={() => setPicked(null)}>
              重新选择
            </Text>
          </View>
        ) : (
          <View className='upload__pickers'>
            <View className='upload__picker' onClick={pickVideo}>
              <Text className='upload__picker-icon'>🎬</Text>
              <Text className='upload__picker-text'>选择视频</Text>
            </View>
            <View className='upload__picker' onClick={pickImage}>
              <Text className='upload__picker-icon'>🖼️</Text>
              <Text className='upload__picker-text'>选择照片</Text>
            </View>
          </View>
        )}
      </View>

      {/* 选择文件夹 */}
      <View className='upload__card'>
        <View className='upload__label-row'>
          <Text className='upload__label'>上传到</Text>
          <Text className='upload__new' onClick={() => setPromptVisible(true)}>
            ＋ 新建文件夹
          </Text>
        </View>
        <View className='upload__folders'>
          {folders.map(folder => (
            <View
              key={folder.id}
              className={`upload__folder ${folder.id === folderId ? 'is-active' : ''}`}
              onClick={() => setFolderId(folder.id)}
            >
              {folder.name}
              {folder.isDefault && <Text className='upload__folder-tag'>默认</Text>}
            </View>
          ))}
        </View>
      </View>

      {/* 上传进度 */}
      {uploading && (
        <View className='upload__card'>
          <View className='upload__label'>上传进度</View>
          <Progress percent={percent} strokeWidth={8} activeColor='#2E7D32' active />
          <Text className='upload__percent'>{percent}%</Text>
        </View>
      )}

      <View className='upload__footer'>
        <Button className='btn-primary' loading={uploading} onClick={handleUpload}>
          上传到「{currentFolder?.name || '网球高手'}」
        </Button>
        <View className='upload__tip'>
          视频建议 10 分钟以内；上传后可发起 AI 动作分析或比赛分析
        </View>
      </View>

      <PromptModal
        visible={promptVisible}
        title='新建文件夹'
        placeholder='如：比赛录像、正手专项'
        onCancel={() => setPromptVisible(false)}
        onConfirm={submitFolder}
      />
    </View>
  </>
  )
}