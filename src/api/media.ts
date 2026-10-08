import type { MediaFolder, MediaItem, MediaType } from '../types/media'
import { del, get, post, put } from '../utils/request'

/** 成长记录媒体库接口 */

/** GET /media/folders */
export const apiGetFolders = () => get<MediaFolder[]>('/media/folders')

/** POST /media/folders */
export const apiCreateFolder = (name: string) =>
  post<MediaFolder>('/media/folders', { name })

/** PUT /media/folders/:id */
export const apiRenameFolder = (id: string, name: string) =>
  put<MediaFolder>(`/media/folders/${id}`, { name })

/** DELETE /media/folders/:id —— 文件夹内媒体会移回默认文件夹 */
export const apiDeleteFolder = (id: string) =>
  del<null>(`/media/folders/${id}`)

/** GET /media/items?folderId= */
export const apiGetMedias = (folderId?: string) =>
  get<MediaItem[]>('/media/items', folderId ? { folderId } : undefined)

/** GET /media/items/:id */
export const apiGetMedia = (id: string) => get<MediaItem>(`/media/items/${id}`)

export interface CreateMediaPayload {
  /** 不传则落入默认文件夹「网球高手」 */
  folderId?: string
  type: MediaType
  /** 已直传 OSS 的地址 */
  url: string
  cover?: string
  title?: string
  duration?: number
  size?: number
  recordActivity?: boolean
}

/** POST /media/items —— 登记已上传的媒体 */
export const apiCreateMedia = (payload: CreateMediaPayload) =>
  post<MediaItem>('/media/items', payload)

/** PUT /media/items/:id/folder */
export const apiMoveMedia = (id: string, folderId: string) =>
  put<MediaItem>(`/media/items/${id}/folder`, { folderId })

/** DELETE /media/items/:id */
export const apiDeleteMedia = (id: string) => del<null>(`/media/items/${id}`)
