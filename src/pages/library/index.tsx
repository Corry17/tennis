import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Image, Text, View } from '@tarojs/components'

import PromptModal from '../../components/PromptModal'
import {
  createFolder,
  DEFAULT_FOLDER_NAME,
  fetchFolders
} from '../../services/media'
import type { MediaFolder } from '../../types/media'
import { ensureLogin } from '../../utils/auth'
import './index.scss'
import NavBar from '../../components/NavBar'

/** 素材库：打球视频与照片按文件夹管理，是球技分析的素材来源 */
export default function Library() {
  const [folders, setFolders] = useState<MediaFolder[]>([])
  const [loading, setLoading] = useState(true)
  const [promptVisible, setPromptVisible] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      setFolders(await fetchFolders())
    } catch (err) {
      console.error('[library] load folders failed', err)
    } finally {
      setLoading(false)
    }
  }

  useDidShow(() => {
    if (!ensureLogin('登录后可管理素材库')) return
    load()
  })

  const submitFolder = async (name: string) => {
    if (!name) {
      Taro.showToast({ title: '请输入文件夹名称', icon: 'none' })
      return
    }
    try {
      await createFolder(name)
      setPromptVisible(false)
      Taro.showToast({ title: '创建成功', icon: 'success' })
      load()
    } catch (err) {
      Taro.showToast({ title: (err as Error).message, icon: 'none' })
    }
  }

  const total = folders.reduce((sum, item) => sum + item.count, 0)

  return (
    <>
      <NavBar title='素材库' />
    <View className='library'>
      <View className='library__header'>
        <View className='library__title'>共 {total} 个素材</View>
        <View className='library__subtitle'>
          默认上传到「{DEFAULT_FOLDER_NAME}」，也可自建文件夹分类
        </View>
      </View>

      {loading ? (
        <View className='library__loading'>加载中…</View>
      ) : (
        <View className='folder-grid'>
          {folders.map(folder => (
            <View
              key={folder.id}
              className='folder'
              onClick={() =>
                Taro.navigateTo({ url: `/pages/library/folder/index?id=${folder.id}` })
              }
            >
              <View className='folder__cover'>
                {folder.cover ? (
                  <Image className='folder__img' src={folder.cover} mode='aspectFill' />
                ) : (
                  <Text className='folder__placeholder'>🎾</Text>
                )}
                {folder.isDefault && <Text className='folder__badge'>默认</Text>}
              </View>
              <Text className='folder__name'>{folder.name}</Text>
              <Text className='folder__count'>{folder.count} 个文件</Text>
            </View>
          ))}

          <View className='folder' onClick={() => setPromptVisible(true)}>
            <View className='folder__cover folder__cover--add'>＋</View>
            <Text className='folder__name'>新建文件夹</Text>
          </View>
        </View>
      )}

      {/* 上传浮钮 */}
      <View
        className='library__fab'
        onClick={() => Taro.navigateTo({ url: '/pages/library/upload/index' })}
      >
        ＋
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