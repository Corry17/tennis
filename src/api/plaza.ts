import type { Post } from '../types/post'
import { del, get, post } from '../utils/request'

/** 广场（论坛）相关接口 */

export interface PostListQuery {
  sport: string
  city: string
  page?: number
  pageSize?: number
}

export interface PostListResult {
  list: Post[]
  total: number
}

/** GET /plaza/posts?sport=&city=&page=&pageSize= */
export const apiGetPosts = (query: PostListQuery) =>
  get<PostListResult>('/plaza/posts', query)

/** GET /plaza/posts/:id */
export const apiGetPost = (id: string) => get<Post>(`/plaza/posts/${id}`)

export interface CreatePostPayload {
  sport: string
  city: string
  content: string
  /** 已上传到 OSS 的图片地址 */
  images: string[]
  tag: string
}

/** POST /plaza/posts */
export const apiCreatePost = (payload: CreatePostPayload) =>
  post<Post>('/plaza/posts', payload)

/** DELETE /plaza/posts/:id */
export const apiDeletePost = (id: string) => del<null>(`/plaza/posts/${id}`)

export interface LikeResult {
  liked: boolean
  likes: number
}

/** POST /plaza/posts/:id/like —— 服务端切换点赞状态并返回最新计数 */
export const apiToggleLike = (id: string) =>
  post<LikeResult>(`/plaza/posts/${id}/like`)

/** POST /plaza/posts/:id/comments */
export const apiAddComment = (id: string, content: string) =>
  post<Post>(`/plaza/posts/${id}/comments`, { content })

/** GET /user/posts —— 我发布的帖子 */
export const apiGetMyPosts = () => get<Post[]>('/user/posts')
