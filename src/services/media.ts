import Taro from '@tarojs/taro'

import {
  apiCreateFolder,
  apiCreateMedia,
  apiDeleteFolder,
  apiDeleteMedia,
  apiGetFolders,
  apiGetMedia,
  apiGetMedias,
  apiMoveMedia,
  apiRenameFolder
} from '../api/media'
import { USE_MOCK } from '../config'
import type { MediaFolder, MediaItem, MediaType } from '../types/media'
import { uploadFile } from '../utils/upload'
import { autoCheckIn } from './growth'

/** 默认文件夹名：上传时不选文件夹就落到这里 */
export const DEFAULT_FOLDER_NAME = '网球高手'

const KEY_FOLDERS = 'tennis_media_folders'
const KEY_MEDIAS = 'tennis_media_items'

const DEFAULT_FOLDER_ID = 'folder_default'

/* ---------------- mock 存储 ---------------- */

function readFolders(): MediaFolder[] {
  const cached = Taro.getStorageSync(KEY_FOLDERS)
  if (cached && Array.isArray(cached) && cached.length) return cached
  const seed: MediaFolder[] = [
    {
      id: DEFAULT_FOLDER_ID,
      name: DEFAULT_FOLDER_NAME,
      isDefault: true,
      count: 0,
      cover: ''
    }
  ]
  Taro.setStorageSync(KEY_FOLDERS, seed)
  return seed
}

function writeFolders(folders: MediaFolder[]) {
  Taro.setStorageSync(KEY_FOLDERS, folders)
}

function readMedias(): MediaItem[] {
  return Taro.getStorageSync(KEY_MEDIAS) || []
}

function writeMedias(items: MediaItem[]) {
  Taro.setStorageSync(KEY_MEDIAS, items)
}

/** mock 模式下文件夹的数量与封面是算出来的，这里补齐 */
function decorateFolders(folders: MediaFolder[]): MediaFolder[] {
  const medias = readMedias()
  return folders.map(folder => {
    const own = medias.filter(item => item.folderId === folder.id)
    return {
      ...folder,
      count: own.length,
      cover: own[0]?.cover || own[0]?.url || ''
    }
  })
}

/* ---------------- 文件夹 ---------------- */

export async function fetchFolders(): Promise<MediaFolder[]> {
  if (!USE_MOCK) return apiGetFolders()
  await new Promise(resolve => setTimeout(resolve, 150))
  return decorateFolders(readFolders())
}

export async function createFolder(name: string): Promise<MediaFolder> {
  if (!USE_MOCK) return apiCreateFolder(name)

  const folders = readFolders()
  if (folders.some(item => item.name === name.trim())) {
    throw new Error('已存在同名文件夹')
  }
  const folder: MediaFolder = {
    id: `folder_${Date.now()}`,
    name: name.trim(),
    isDefault: false,
    count: 0,
    cover: ''
  }
  writeFolders([...folders, folder])
  return folder
}

export async function renameFolder(id: string, name: string): Promise<void> {
  if (!USE_MOCK) {
    await apiRenameFolder(id, name)
    return
  }
  const folders = readFolders()
  const target = folders.find(item => item.id === id)
  if (!target) throw new Error('文件夹不存在')
  if (target.isDefault) throw new Error('默认文件夹不可重命名')
  target.name = name.trim()
  writeFolders(folders)
}

/** 删除文件夹：里面的媒体移回默认文件夹，不跟着删 */
export async function deleteFolder(id: string): Promise<void> {
  if (!USE_MOCK) {
    await apiDeleteFolder(id)
    return
  }
  const folders = readFolders()
  const target = folders.find(item => item.id === id)
  if (!target) throw new Error('文件夹不存在')
  if (target.isDefault) throw new Error('默认文件夹不可删除')

  const medias = readMedias().map(item =>
    item.folderId === id ? { ...item, folderId: DEFAULT_FOLDER_ID } : item
  )
  writeMedias(medias)
  writeFolders(folders.filter(item => item.id !== id))
}

/* ---------------- 媒体 ---------------- */

export async function fetchMedias(folderId?: string): Promise<MediaItem[]> {
  if (!USE_MOCK) return apiGetMedias(folderId)
  await new Promise(resolve => setTimeout(resolve, 150))
  const medias = readMedias()
  return folderId ? medias.filter(item => item.folderId === folderId) : medias
}

export async function fetchMedia(id: string): Promise<MediaItem | undefined> {
  if (!USE_MOCK) return apiGetMedia(id)
  return readMedias().find(item => item.id === id)
}

/**
 * 上传媒体并登记。
 * 远端模式：先直传 OSS，再把地址登记到后端；
 * 未指定 folderId 时由后端落入默认文件夹「网球高手」。
 */
export async function uploadMedia(params: {
  filePath: string
  type: MediaType
  folderId?: string
  title?: string
  duration?: number
  size?: number
  /** 收藏教学视频不代表当天参加了训练。 */
  recordActivity?: boolean
  onProgress?: (percent: number) => void
}): Promise<MediaItem> {
  const { filePath, type, folderId, title, duration, size, onProgress, recordActivity = true } = params

  if (!USE_MOCK) {
    const url = await uploadFile(filePath, 'growth', onProgress)
    return apiCreateMedia({
      folderId,
      type,
      url,
      // 视频封面暂用视频地址，播放器会自行取首帧
      cover: type === 'video' ? '' : url,
      title,
      duration,
      size,
      recordActivity
    })
  }

  onProgress?.(100)
  await new Promise(resolve => setTimeout(resolve, 300))
  const media: MediaItem = {
    id: `media_${Date.now()}`,
    folderId: folderId || DEFAULT_FOLDER_ID,
    type,
    url: filePath,
    cover: type === 'image' ? filePath : '',
    title: title || '',
    duration: duration || 0,
    size: size || 0,
    createdAt: new Date().toISOString(),
    analyses: []
  }
  writeMedias([media, ...readMedias()])
  // 上传素材意味着今天打了球，自动补一条打卡（远端模式由服务端完成）
  if (recordActivity) autoCheckIn()
  return media
}

export async function moveMedia(id: string, folderId: string): Promise<void> {
  if (!USE_MOCK) {
    await apiMoveMedia(id, folderId)
    return
  }
  const medias = readMedias().map(item =>
    item.id === id ? { ...item, folderId } : item
  )
  writeMedias(medias)
}

export async function deleteMedia(id: string): Promise<void> {
  if (!USE_MOCK) {
    await apiDeleteMedia(id)
    return
  }
  writeMedias(readMedias().filter(item => item.id !== id))
}

/** 供分析服务把任务挂到媒体上（mock 模式用） */
export function attachAnalysis(
  mediaId: string,
  ref: { id: string; kind: 'action' | 'match'; status: any }
) {
  const medias = readMedias()
  const target = medias.find(item => item.id === mediaId)
  if (!target) return
  target.analyses = [ref, ...(target.analyses || [])]
  writeMedias(medias)
}

/** 更新 mock 任务在媒体上的状态 */
export function updateAnalysisRef(taskId: string, status: any) {
  const medias = readMedias()
  medias.forEach(item => {
    const ref = (item.analyses || []).find(a => a.id === taskId)
    if (ref) ref.status = status
  })
  writeMedias(medias)
}
