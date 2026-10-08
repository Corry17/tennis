import Taro from '@tarojs/taro'

import {
  apiAddComment,
  apiCreatePost,
  apiDeletePost,
  apiGetMyPosts,
  apiGetPost,
  apiGetPosts,
  apiToggleLike
} from '../api/plaza'
import { USE_MOCK } from '../config'
import { DEFAULT_CITY } from '../constants/plaza'
import type { Post, PostComment } from '../types/post'
import { uploadFiles } from '../utils/upload'
import { getProfile } from '../utils/storage'

export type { Post, PostComment }

/**
 * 广场帖子服务。
 * USE_MOCK = true 时读写本地缓存（原型/无后端）；
 * USE_MOCK = false 时走真实 HTTP 接口。页面调用方式不变。
 */

/** 话题标签选项 */
export const POST_TAGS = ['训练心得', '约球', '装备', '球场', '赛事', '闲聊']

const KEY_POSTS = 'tennis_plaza_posts'

/** 内置演示帖（仅 mock 模式使用） */
const SEED_POSTS: Post[] = [
  {
    id: 'p1',
    sport: 'tennis',
    city: DEFAULT_CITY,
    author: '林小球',
    level: 'NTRP 3.5',
    time: '10 分钟前',
    content:
      '今天在香蜜湖打了两小时，正手终于稳定了。分享一下我的引拍改进心得：以前总是等球到身前才引拍，导致击球点偏后；现在改成对手击球瞬间就完成引拍，击球点明显提前，球质提升很多。',
    images: [],
    tag: '训练心得',
    likes: 24,
    liked: false,
    comments: [
      { id: 'c1', author: 'Ace 王', content: '同感！引拍时机是业余最容易忽略的点。', time: '5 分钟前' },
      { id: 'c2', author: '球拍收藏家', content: '请问是在哪片场地？想去打', time: '2 分钟前' }
    ]
  },
  {
    id: 'p2',
    sport: 'tennis',
    city: DEFAULT_CITY,
    author: 'Ace 王',
    level: 'NTRP 4.0',
    time: '1 小时前',
    content: '周六上午莲花山有空位，缺两人双打，水平 3.0 以上，AA 制。有意的评论区留个联系方式。',
    images: [],
    tag: '约球',
    likes: 12,
    liked: false,
    comments: [
      { id: 'c3', author: '新手小白', content: '我 2.5 可以蹭一下吗', time: '40 分钟前' }
    ]
  },
  {
    id: 'p3',
    sport: 'tennis',
    city: DEFAULT_CITY,
    author: '球拍收藏家',
    level: 'NTRP 2.5',
    time: '3 小时前',
    content: '新手求推荐一支好上手的拍子，预算 800 以内，主要打双打，力量偏小。',
    images: [],
    tag: '装备',
    likes: 8,
    liked: false,
    comments: []
  },
  {
    id: 'p4',
    sport: 'badminton',
    city: DEFAULT_CITY,
    author: '羽球阿哲',
    level: '中级',
    time: '2 小时前',
    content: '今晚体育馆 3 号场，缺一人打双打，8 点到 10 点。',
    images: [],
    tag: '约球',
    likes: 5,
    liked: false,
    comments: []
  },
  {
    id: 'p5',
    sport: 'basketball',
    city: DEFAULT_CITY,
    author: '野球大叔',
    level: '校队水平',
    time: '5 小时前',
    content: '周末莲花山半场 3V3 缺 2 人，会跑位传球的来，AA 场地费。',
    images: [],
    tag: '约球',
    likes: 18,
    liked: false,
    comments: [
      { id: 'c4', author: '三分雨', content: '我可以，周六下午有空', time: '3 小时前' }
    ]
  }
]

function readPosts(): Post[] {
  const cached = Taro.getStorageSync(KEY_POSTS)
  if (cached && Array.isArray(cached) && cached.length) {
    // 兼容旧版本缓存：缺失字段补默认值，避免渲染时崩溃
    return cached.map(post => ({
      images: [],
      comments: [],
      liked: false,
      ...post
    }))
  }
  Taro.setStorageSync(KEY_POSTS, SEED_POSTS)
  return SEED_POSTS
}

function writePosts(posts: Post[]) {
  Taro.setStorageSync(KEY_POSTS, posts)
}

/** 按运动项目和城市查询帖子列表 */
export async function fetchPosts(sport: string, city: string): Promise<Post[]> {
  if (!USE_MOCK) {
    const res = await apiGetPosts({ sport, city })
    return res.list
  }
  await new Promise(resolve => setTimeout(resolve, 200))
  return readPosts().filter(post => post.sport === sport && post.city === city)
}

/** 查询帖子详情 */
export async function fetchPost(id: string): Promise<Post | undefined> {
  if (!USE_MOCK) return apiGetPost(id)
  return readPosts().find(post => post.id === id)
}

/** 同步版详情读取，仅 mock 模式可用（页面首屏同步渲染用） */
export function getPost(id: string): Post | undefined {
  return readPosts().find(post => post.id === id)
}

/** 发布帖子：远端模式下先把图片直传 OSS，再提交地址 */
export async function createPost(data: {
  sport: string
  city: string
  content: string
  images: string[]
  tag: string
}): Promise<Post> {
  if (!USE_MOCK) {
    const images = data.images.length
      ? await uploadFiles(data.images, 'post')
      : []
    return apiCreatePost({ ...data, images })
  }

  await new Promise(resolve => setTimeout(resolve, 400))
  const profile = getProfile()
  const post: Post = {
    id: `p_${Date.now()}`,
    ...data,
    author: profile?.nickname || '我',
    level: profile?.ntrp ? `NTRP ${profile.ntrp}` : '未评分',
    time: '刚刚',
    likes: 0,
    liked: false,
    comments: [],
    mine: true
  }
  writePosts([post, ...readPosts()])
  return post
}

/** 点赞/取消点赞 */
export async function toggleLikeAsync(id: string): Promise<Post | undefined> {
  if (!USE_MOCK) {
    const { liked, likes } = await apiToggleLike(id)
    const post = await fetchPost(id)
    return post ? { ...post, liked, likes } : undefined
  }
  return toggleLike(id)
}

/** 点赞的同步实现（mock 模式，页面即时更新用） */
export function toggleLike(id: string): Post | undefined {
  const posts = readPosts()
  const target = posts.find(post => post.id === id)
  if (!target) return undefined
  target.liked = !target.liked
  target.likes += target.liked ? 1 : -1
  writePosts(posts)
  return target
}

/** 发表评论 */
export async function addCommentAsync(
  id: string,
  content: string
): Promise<Post | undefined> {
  if (!USE_MOCK) return apiAddComment(id, content)
  return addComment(id, content)
}

/** 评论的同步实现（mock 模式） */
export function addComment(id: string, content: string): Post | undefined {
  const posts = readPosts()
  const target = posts.find(post => post.id === id)
  if (!target) return undefined
  const profile = getProfile()
  target.comments.push({
    id: `c_${Date.now()}`,
    author: profile?.nickname || '我',
    content,
    time: '刚刚'
  })
  writePosts(posts)
  return target
}

/** 删除自己的帖子 */
export async function deletePostAsync(id: string): Promise<void> {
  if (!USE_MOCK) {
    await apiDeletePost(id)
    return
  }
  deletePost(id)
}

/** 删除的同步实现（mock 模式） */
export function deletePost(id: string) {
  writePosts(readPosts().filter(post => post.id !== id))
}

/** 我发布的帖子 */
export async function fetchMyPosts(): Promise<Post[]> {
  if (!USE_MOCK) return apiGetMyPosts()
  return getMyPosts()
}

/** 我的帖子同步实现（mock 模式） */
export function getMyPosts(): Post[] {
  return readPosts().filter(post => post.mine)
}

/** 个人主页统计（mock 模式本地聚合，远端模式由 GET /user/stats 提供） */
export function getMyStats(): {
  posts: number
  likes: number
  comments: number
} {
  const mine = getMyPosts()
  return {
    posts: mine.length,
    likes: mine.reduce((sum, post) => sum + post.likes, 0),
    comments: mine.reduce((sum, post) => sum + post.comments.length, 0)
  }
}
