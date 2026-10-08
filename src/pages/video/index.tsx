import { useRef, useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Button, Input, Picker, ScrollView, Text, Textarea, Video as Player, View } from '@tarojs/components'
import PromptModal from '../../components/PromptModal'
import NavBar from '../../components/NavBar'
import { addLearningItem, createLearningCollection, deleteLearningCollection, getLearningLibrary, LearningCollection, LearningItem, markLearningOpened, removeLearningItem, transferLearningItem, updateLearningCollection, updateLearningItem } from '../../services/learning'
import AppIcon from '../../components/AppIcon'
import ScopeNotice from '../../components/ScopeNotice'
import { fetchMedia, fetchMedias, uploadMedia } from '../../services/media'
import type { MediaItem } from '../../types/media'
import { ensureLogin } from '../../utils/auth'
import { isLoggedIn } from '../../utils/storage'
import { safeBookmark } from '../../services/localData'
import { USE_MOCK } from '../../config'
import './index.scss'

const EMPTY_BOOKMARK = { title: '', url: '' }

export default function Video() {
  const router = useRouter()
  const handledItem = useRef('')
  const sourceRequest = useRef(0)
  const [library, setLibrary] = useState(getLearningLibrary)
  const [loggedIn, setLoggedIn] = useState(isLoggedIn)
  const [category, setCategory] = useState('system_0')
  const [keyword, setKeyword] = useState('')
  const [sort, setSort] = useState('newest')
  const [grid, setGrid] = useState(false)
  const [manage, setManage] = useState(false)
  const [prompt, setPrompt] = useState<{ kind: string; id?: string; value?: string } | null>(null)
  const [bookmark, setBookmark] = useState<typeof EMPTY_BOOKMARK | null>(null)
  const [sources, setSources] = useState<MediaItem[] | null>(null)
  const [selected, setSelected] = useState<LearningItem | null>(null)
  const [media, setMedia] = useState<MediaItem | null>(null)
  const [edit, setEdit] = useState({ title: '', note: '', tags: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [speed, setSpeed] = useState(1)
  const position = useRef(0)
  const saving = useRef(false)
  const refresh = () => setLibrary(getLearningLibrary())
  useDidShow(() => {
    refresh(); setLoggedIn(isLoggedIn())
    const itemId = router.params.itemId || ''
    if (itemId && handledItem.current !== itemId && isLoggedIn()) {
      handledItem.current = itemId
      const item = getLearningLibrary().items.find(i => i.id === itemId)
      if (item) { setCategory(item.collectionId); void openItem(item) }
      else setError('这条收藏已被移除，请选择其他内容')
    }
  })
  const collections = library.collections.filter(c => !c.hidden)
  const target = collections.find(c => c.id === category)?.id || collections[0]?.id || ''
  const query = keyword.trim().toLowerCase()
  const filtered = (loggedIn ? library.items : []).filter(i => i.collectionId === target && `${i.title} ${i.note} ${i.tags.join(' ')}`.toLowerCase().includes(query))
    .sort((a, b) => sort === 'title' ? a.title.localeCompare(b.title, 'zh') : b.createdAt - a.createdAt)

  const run = async (action: () => void | Promise<void>) => {
    if (!ensureLogin('登录后管理学习集合') || saving.current) return
    saving.current = true; setBusy(true); setError('')
    try { await action(); refresh() } catch (err) { setError(err instanceof Error ? err.message : '操作失败，请重试') }
    finally { saving.current = false; setBusy(false) }
  }
  const openItem = async (item: LearningItem) => {
    if (!ensureLogin('登录后查看个人收藏')) return
    const version = ++sourceRequest.current
    setSelected(item); setMedia(null); setError(''); setSpeed(1); position.current = item.position
    setEdit({ title: item.title, note: item.note, tags: item.tags.join('，') })
    try { markLearningOpened(item.id); refresh() } catch (err) { setError(err instanceof Error ? err.message : '最近学习记录未保存') }
    if (item.kind === 'media') {
      try {
        const source = await fetchMedia(item.mediaId)
        if (!source) throw new Error('原视频已移除，请从素材库重新关联')
        if (version === sourceRequest.current) setMedia(source)
      } catch (err) { if (version === sourceRequest.current) setError(err instanceof Error ? err.message : '读取视频失败') }
    }
  }
  const saveProgress = () => {
    if (!selected || selected.kind !== 'media' || !isLoggedIn()) return
    try { updateLearningItem(selected.id, { position: position.current }) } catch (err) { setError(err instanceof Error ? err.message : '进度保存失败') }
  }
  const upload = () => run(async () => {
    const file = await Taro.chooseVideo({ sourceType: ['album'], compressed: false })
    if (file.size > 500 * 1024 * 1024) throw new Error('每条视频不能超过500MB')
    const source = await uploadMedia({ filePath: file.tempFilePath, type: 'video', title: '我的学习视频', duration: file.duration, size: file.size, recordActivity: false })
    addLearningItem({ collectionId: target, title: source.title, kind: 'media', mediaId: source.id })
  })
  const confirmPrompt = (value: string) => run(() => {
    if (prompt?.kind === 'new') setCategory(createLearningCollection(value).id)
    if (prompt?.kind === 'rename' && prompt.id) updateLearningCollection(prompt.id, { name: value })
    if (prompt?.kind === 'cover' && prompt.id) updateLearningCollection(prompt.id, { cover: value })
    setPrompt(null)
  })

  const chooseAdd = async () => {
    if (!target || busy || !ensureLogin('登录后管理学习集合')) return
    try {
      const { tapIndex } = await Taro.showActionSheet({ itemList: ['从相册添加视频', '关联素材库视频', '收藏教程链接'] })
      if (tapIndex === 0) void upload()
      if (tapIndex === 1) void run(async () => setSources((await fetchMedias()).filter(m => m.type === 'video')))
      if (tapIndex === 2) { setError(''); setBookmark(EMPTY_BOOKMARK) }
    } catch { /* 关闭选择面板不改变内容。 */ }
  }
  const manageCollection = (c: LearningCollection) => run(async () => {
    const actions = [c.hidden ? '显示集合' : '隐藏集合', c.pinned ? '取消置顶' : '置顶集合', '设置封面文字', ...(!c.system ? ['重命名', '删除集合'] : [])]
    let index: number
    try { index = (await Taro.showActionSheet({ itemList: actions })).tapIndex } catch { return }
    if (index === 0) updateLearningCollection(c.id, { hidden: !c.hidden })
    if (index === 1) updateLearningCollection(c.id, { pinned: !c.pinned })
    if (index === 2) setPrompt({ kind: 'cover', id: c.id, value: c.cover })
    if (index === 3) setPrompt({ kind: 'rename', id: c.id, value: c.name })
    if (index === 4) {
      const result = await Taro.showModal({ title: '删除集合', content: '移除集合与收藏记录，素材库的原视频不受影响。' })
      if (result.confirm) deleteLearningCollection(c.id)
    }
  })

  return (
    <View className='vi-page'>
      <NavBar title='学习视频' />

      <View className='vi-header'>
        <View><Text className='vi-header__title'>练球，也要会看球。</Text><Text className='vi-header__desc'>按技术整理你的学习书架</Text></View>
        <Button className='biz-button' disabled={busy || !target} onClick={chooseAdd}><AppIcon name='plus' tone='white' size='sm' />添加收藏</Button>
      </View>
      <View className='vi-collection-head'>
        <Text>我的集合</Text><View className='vi-head-actions'><Button className='ui-text-button' onClick={() => { if (ensureLogin()) setPrompt({ kind: 'new' }) }}>新建</Button><Button className='ui-text-button' onClick={() => setManage(!manage)}>{manage ? '完成管理' : '管理'}</Button></View>
      </View>
      <ScrollView scrollX className='vi-shelf'>
        <View className='vi-shelf__inner'>{(manage ? library.collections : collections).map(c => <Button key={c.id} className={`vi-folder ${c.id === target && !manage ? 'is-selected' : ''} ${c.hidden ? 'is-hidden' : ''}`} aria-label={`${c.name}${manage ? '，管理集合' : ''}`} onClick={() => manage ? manageCollection(c) : setCategory(c.id)}>
          <View className='vi-folder__cover'><Text>{c.cover}</Text><AppIcon name={manage ? 'more' : 'book'} tone={c.id === target && !manage ? 'white' : 'muted'} size='sm' /></View>
          <Text className='vi-folder__name'>{c.name}</Text><Text className='vi-folder__count'>{c.hidden ? '已隐藏' : `${loggedIn ? library.items.filter(i => i.collectionId === c.id).length : 0} 条收藏`}</Text>
        </Button>)}</View>
      </ScrollView>
      <View className='biz-body'>
        <View className='vi-search'><AppIcon name='search' tone='muted' size='sm' /><Input className='vi-search__input' placeholder='搜索标题、笔记或标签' value={keyword} onInput={e => setKeyword(e.detail.value)} /></View>
        {!loggedIn && <Button className='biz-button' onClick={() => ensureLogin('登录后管理学习集合')}>登录后开始收藏</Button>}
        {!target && <Text className='biz-note'>所有集合已隐藏，请先在「管理集合」中显示一个集合。</Text>}
        {error && !selected && <Text className='biz-error'>{error}</Text>}
        <View className='vi-toolbar'>
          <Text className='biz-note'>{filtered.length} 条收藏</Text><View className='vi-head-actions'>
          <Button className='ui-text-button' onClick={() => setSort(sort === 'title' ? 'newest' : 'title')}>{sort === 'title' ? '按标题' : '最新收藏'}<AppIcon name='down' size='sm' /></Button>
          <Button className='ui-icon-button' aria-label={grid ? '切换列表视图' : '切换宫格视图'} onClick={() => setGrid(!grid)}><AppIcon name={grid ? 'list' : 'plaza'} tone='muted' size='sm' /></Button>
        </View></View>
        {filtered.length === 0 && <View className='vi-empty'><View className='vi-empty__icon'><AppIcon name='book' size='lg' /></View><Text className='vi-empty__title'>{keyword ? '没有找到这条内容' : '为下一次进步，留一条笔记'}</Text><Text className='biz-note'>{keyword ? '试试其他标题、笔记或标签。' : '自己的训练视频、好教程，都可以收藏到这里。'}</Text>{!keyword && target && <Button className='ui-text-button' onClick={chooseAdd}>添加第一条收藏<AppIcon name='plus' size='sm' /></Button>}</View>}
        <View className={grid ? 'vi-items vi-items--grid' : 'vi-items'}>
          {filtered.map(item => <Button key={item.id} className='vi-card' onClick={() => openItem(item)}>
            <View className='vi-card__art'><AppIcon name={item.kind === 'bookmark' ? 'link' : 'play'} size='lg' /></View>
            <View className='vi-card__info'>
              <Text className='vi-card__title'>{item.title}</Text>
              <Text className='biz-note'>{item.kind === 'media' ? '站内视频' : '来源书签'}{item.position > 0 ? ` · 上次看到 ${Math.floor(item.position)} 秒` : ''}</Text>
              {item.note && <Text className='biz-meta'>{item.note.slice(0, 80)}</Text>}
              <View className='vi-card__tags'>{item.tags.map(t => <Text key={t} className='vi-card__tag'>{t}</Text>)}</View>
            </View>
          </Button>)}
        </View>
        <ScopeNotice summary='仅保存在本机 · 未同步云端' detail={`集合与笔记仅保存在此设备。${USE_MOCK ? '预览模式的视频地址可能失效，请保留原文件。' : '视频上传使用已配置的素材服务。'}链接收藏不下载或搬运第三方视频。`} />
      </View>
      <PromptModal visible={!!prompt} title={prompt?.kind === 'new' ? '新建集合' : prompt?.kind === 'cover' ? '设置封面文字' : '重命名集合'} defaultValue={prompt?.value} maxlength={prompt?.kind === 'cover' ? 2 : 20} onCancel={() => setPrompt(null)} onConfirm={confirmPrompt} />
      {bookmark && <View className='biz-sheet'>
        <View className='biz-sheet__panel'>
          <Text className='biz-title'>收藏教程链接</Text><Text className='biz-note'>仅保存书签，不下载或搬运第三方视频。</Text>
          <Text className='biz-label'>标题</Text><Input className='biz-input' value={bookmark.title} maxlength={60} onInput={e => setBookmark({ ...bookmark, title: e.detail.value })} />
          <Text className='biz-label'>http / https 链接</Text><Input className='biz-input' value={bookmark.url} maxlength={2048} onInput={e => setBookmark({ ...bookmark, url: e.detail.value })} />
          {error && <Text className='biz-error'>{error}</Text>}
          <View className='biz-row'><Button className='biz-button biz-button--secondary' onClick={() => { setBookmark(null); setError('') }}>取消</Button><Button className='biz-button' disabled={busy} onClick={() => run(() => { addLearningItem({ collectionId: target, ...bookmark, kind: 'bookmark' }); setBookmark(null) })}>保存书签</Button></View>
        </View>
      </View>}
      {sources && <View className='biz-sheet'><View className='biz-sheet__panel'>
        <Text className='biz-title'>关联素材库视频</Text><Text className='biz-note'>只建立引用，不重复上传文件。</Text>
        {sources.length === 0 && <Text className='biz-note'>素材库暂无视频，可先从相册添加。</Text>}
        {sources.map(source => <Button key={source.id} className='biz-button biz-button--secondary' disabled={busy} onClick={() => run(() => { addLearningItem({ collectionId: target, title: source.title || '未命名视频', kind: 'media', mediaId: source.id }); setSources(null) })}>{source.title || '未命名视频'}</Button>)}
        {error && <Text className='biz-error'>{error}</Text>}<Button className='biz-button' onClick={() => setSources(null)}>关闭</Button>
      </View></View>}
      {selected && <View className='biz-sheet'><View className='biz-sheet__panel'>
        <View className='biz-row biz-row--between'><Text className='biz-title'>{selected.title}</Text><Button className='biz-button biz-button--secondary' onClick={() => { saveProgress(); sourceRequest.current++; setSelected(null); refresh() }}>关闭</Button></View>
        {selected.kind === 'media' && media && <>
          <Player id='learning-player' className='vi-player' src={media.url} controls initialTime={selected.position} onTimeUpdate={e => { position.current = e.detail.currentTime }} onPause={saveProgress} onEnded={saveProgress} onError={() => setError('视频无法播放，请检查网络或重新关联原视频')} />
          <View className='biz-row'>{[0.5, 1, 1.5, 2].map(rate => <Button key={rate} className={`biz-chip ${speed === rate ? 'is-selected' : ''}`} onClick={() => { Taro.createVideoContext('learning-player').playbackRate(rate); setSpeed(rate) }}>{rate} 倍速</Button>)}</View>
        </>}
        {selected.kind === 'bookmark' && <><Text className='biz-note'>第三方教程书签，请前往来源网站观看。</Text><Button className='biz-button biz-button--secondary' onClick={() => run(async () => { await Taro.setClipboardData({ data: safeBookmark(selected.url) }) })}>复制来源链接</Button></>}
        <Text className='biz-label'>标题</Text><Input className='biz-input' value={edit.title} maxlength={60} onInput={e => setEdit({ ...edit, title: e.detail.value })} />
        <Text className='biz-label'>学习笔记</Text><Textarea className='biz-input biz-textarea' value={edit.note} maxlength={1000} onInput={e => setEdit({ ...edit, note: e.detail.value })} />
        <Text className='biz-label'>标签（逗号分隔，最多8个）</Text><Input className='biz-input' value={edit.tags} maxlength={103} onInput={e => setEdit({ ...edit, tags: e.detail.value })} />
        {error && <Text className='biz-error'>{error}</Text>}
        <View className='biz-row'>
          <Button className='biz-button' disabled={busy} onClick={() => run(() => { updateLearningItem(selected.id, { ...edit, tags: edit.tags.split(/[,，]/).map(t => t.trim()).filter(Boolean), position: position.current }); Taro.showToast({ title: '已保存', icon: 'success' }) })}>保存笔记</Button>
          {[false, true].map(copy => <Picker key={String(copy)} mode='selector' range={collections.map(c => c.name)} onChange={e => run(() => { transferLearningItem(selected.id, collections[Number(e.detail.value)].id, copy); setSelected(null) })}><View className='biz-button biz-button--secondary'>{copy ? '复制到集合' : '移动到集合'}</View></Picker>)}
          <Button className='biz-button biz-button--danger' onClick={() => run(async () => { const res = await Taro.showModal({ title: '移除收藏', content: '只移除收藏，不删除素材库中的原视频。' }); if (res.confirm) { removeLearningItem(selected.id); setSelected(null) } })}>移除收藏</Button>
        </View>
      </View></View>}
    </View>
  )
}