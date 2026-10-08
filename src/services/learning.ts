import { boundedText, localId, readLocal, requireLocalLogin, safeBookmark, saveLocal } from './localData'

export interface LearningCollection {
  id: string
  name: string
  system: boolean
  hidden: boolean
  pinned: boolean
  cover: string
}
export interface LearningItem {
  id: string
  collectionId: string
  title: string
  kind: 'media' | 'bookmark'
  mediaId: string
  url: string
  note: string
  tags: string[]
  position: number
  createdAt: number
  lastOpenedAt?: number
}
const KEY = 'tennis_learning_v1'
const names = ['正手击球', '反手击球', '发球', '截击', '高压', '切削']

export function getLearningLibrary(): { collections: LearningCollection[]; items: LearningItem[] } {
  const raw = readLocal(KEY) as any
  const cached = Array.isArray(raw?.collections) ? raw.collections : []
  const customs = cached.filter((c: any) => c && typeof c.id === 'string' && !c.id.startsWith('system_') && typeof c.name === 'string')
  const bases = names.map((name, i) => ({ id: `system_${i}`, name, system: true, hidden: false, pinned: false, cover: name[0] }))
  const collections: LearningCollection[] = [...bases, ...customs].map(c => {
    const stored = cached.find((item: any) => item?.id === c.id)
    return { ...c, system: c.id.startsWith('system_'), hidden: stored?.hidden === true, pinned: stored?.pinned === true, cover: typeof stored?.cover === 'string' ? stored.cover : c.cover || c.name[0] }
  }).sort((a, b) => Number(b.pinned) - Number(a.pinned))
  const valid = Array.isArray(raw?.items) ? raw.items : []
  const items: LearningItem[] = valid.filter((i: any) => i && typeof i.id === 'string' && typeof i.title === 'string' && ['media', 'bookmark'].includes(i.kind) && collections.some(c => c.id === i.collectionId))
    .map((i: any) => ({ ...i, note: typeof i.note === 'string' ? i.note : '', tags: Array.isArray(i.tags) ? i.tags.filter(t => typeof t === 'string') : [], position: Number.isFinite(i.position) && i.position >= 0 ? i.position : 0, url: typeof i.url === 'string' ? i.url : '', mediaId: typeof i.mediaId === 'string' ? i.mediaId : '', createdAt: Number.isFinite(i.createdAt) ? i.createdAt : 0, lastOpenedAt: Number.isFinite(i.lastOpenedAt) && i.lastOpenedAt > 0 ? i.lastOpenedAt : 0 }))
  return { collections, items }
}

export function createLearningCollection(name: string): LearningCollection {
  requireLocalLogin()
  const state = getLearningLibrary()
  const title = boundedText(name, '集合名称', 20)
  if (state.collections.some(c => c.name === title)) throw new Error('已存在同名集合')
  const collection: LearningCollection = { id: localId('collection'), name: title, system: false, hidden: false, pinned: false, cover: title[0] }
  saveLocal(KEY, { ...state, collections: [...state.collections, collection] })
  return collection
}

export function updateLearningCollection(id: string, patch: Partial<Pick<LearningCollection, 'name' | 'hidden' | 'pinned' | 'cover'>>): void {
  requireLocalLogin()
  const state = getLearningLibrary()
  const item = state.collections.find(c => c.id === id)
  if (!item) throw new Error('集合不存在')
  if (patch.name !== undefined) {
    if (item.system) throw new Error('预置集合不可重命名')
    const name = boundedText(patch.name, '集合名称', 20)
    if (state.collections.some(c => c.id !== id && c.name === name)) throw new Error('已存在同名集合')
    item.name = name
  }
  if (patch.cover !== undefined) item.cover = boundedText(patch.cover, '封面文字', 2)
  if (patch.hidden !== undefined) item.hidden = patch.hidden
  if (patch.pinned !== undefined) item.pinned = patch.pinned
  saveLocal(KEY, state)
}

export function deleteLearningCollection(id: string): void {
  requireLocalLogin()
  const state = getLearningLibrary()
  if (state.collections.find(c => c.id === id)?.system) throw new Error('预置集合不可删除，可隐藏')
  saveLocal(KEY, { collections: state.collections.filter(c => c.id !== id), items: state.items.filter(i => i.collectionId !== id) })
}

export function addLearningItem(data: { collectionId: string; title: string; kind: LearningItem['kind']; mediaId?: string; url?: string }): LearningItem {
  requireLocalLogin()
  const state = getLearningLibrary()
  if (!state.collections.some(c => c.id === data.collectionId)) throw new Error('请选择集合')
  const title = boundedText(data.title, '标题', 60)
  const url = data.kind === 'bookmark' ? safeBookmark(data.url || '') : ''
  const mediaId = data.kind === 'media' ? boundedText(data.mediaId, '素材', 120) : ''
  if (!['media', 'bookmark'].includes(data.kind)) throw new Error('不支持的收藏类型')
  if (state.items.some(i => i.collectionId === data.collectionId && i.kind === data.kind && (mediaId ? i.mediaId === mediaId : i.url === url))) throw new Error('该内容已收藏到此集合')
  if (state.items.length >= 1000) throw new Error('收藏已达本机上限，请先整理')
  const item: LearningItem = { id: localId('learn'), collectionId: data.collectionId, title, kind: data.kind, mediaId, url, note: '', tags: [], position: 0, createdAt: Date.now() }
  saveLocal(KEY, { ...state, items: [item, ...state.items] })
  return item
}

export function updateLearningItem(id: string, patch: Partial<Pick<LearningItem, 'title' | 'note' | 'tags' | 'position'>>): void {
  requireLocalLogin()
  const state = getLearningLibrary()
  const item = state.items.find(i => i.id === id)
  if (!item) throw new Error('收藏不存在')
  if (patch.title !== undefined) item.title = boundedText(patch.title, '标题', 60)
  if (patch.note !== undefined) item.note = boundedText(patch.note, '笔记', 1000, true)
  if (patch.tags !== undefined) {
    if (!Array.isArray(patch.tags) || patch.tags.length > 8) throw new Error('最多添加8个标签')
    item.tags = Array.from(new Set(patch.tags.map(t => boundedText(t, '标签', 12))))
  }
  if (patch.position !== undefined) {
    if (!Number.isFinite(patch.position) || patch.position < 0) throw new Error('播放进度不正确')
    item.position = patch.position
  }
  saveLocal(KEY, state)
}

export function transferLearningItem(id: string, collectionId: string, copy = false): LearningItem {
  requireLocalLogin()
  const state = getLearningLibrary()
  const item = state.items.find(i => i.id === id)
  if (!item || !state.collections.some(c => c.id === collectionId)) throw new Error('收藏或目标集合不存在')
  if (item.collectionId === collectionId) return item
  const existing = state.items.find(i => i.collectionId === collectionId && i.kind === item.kind && (item.mediaId ? i.mediaId === item.mediaId : i.url === item.url))
  const target = existing || { ...item, id: copy ? localId('learn') : item.id, collectionId }
  const rest = copy ? state.items : state.items.filter(i => i.id !== id)
  saveLocal(KEY, { ...state, items: existing ? rest : [target, ...rest] })
  return target
}

/** 只记最近访问，不篡改播放位置、标题或收藏时间。 */
export function markLearningOpened(id: string, now = Date.now()): void {
  requireLocalLogin()
  const state = getLearningLibrary()
  const item = state.items.find(i => i.id === id)
  if (!item) throw new Error('收藏不存在')
  if (!Number.isFinite(now) || now < 0) throw new Error('访问时间不正确')
  item.lastOpenedAt = now
  saveLocal(KEY, state)
}

export function removeLearningItem(id: string): void {
  requireLocalLogin()
  const state = getLearningLibrary()
  saveLocal(KEY, { ...state, items: state.items.filter(i => i.id !== id) })
}
