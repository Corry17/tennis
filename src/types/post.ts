/** 广场帖子相关类型（api 层与 service 层共用） */

export interface PostComment {
  id: string
  author: string
  content: string
  time: string
}

export interface Post {
  id: string
  /** 所属运动项目 key，见 constants/plaza SPORTS */
  sport: string
  /** 所属城市 */
  city: string
  author: string
  /** 作者水平，如 NTRP 3.5 */
  level: string
  time: string
  content: string
  /** 图片地址（mock 时为本地临时路径，接后端后为 OSS 地址） */
  images: string[]
  /** 话题标签 */
  tag: string
  likes: number
  /** 当前用户是否已点赞 */
  liked: boolean
  comments: PostComment[]
  /** 是否为当前用户发布 */
  mine?: boolean
}
