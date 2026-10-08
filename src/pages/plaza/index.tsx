import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Input, ScrollView, Text, View } from '@tarojs/components'
import AppIcon from '../../components/AppIcon'

import TabBar from '../../components/TabBar'
import CreateSquadModal from './components/CreateSquadModal'
import {
  DEFAULT_SPORT,
  DEFAULT_TAB,
  PLAZA_TABS,
  Sport,
  SPORTS
} from '../../constants/plaza'
import { fetchPosts, Post, toggleLike } from '../../services/plaza'
import { createSquad } from '../../services/plazaFeed'
import { ensureLogin } from '../../utils/auth'
import { getCity, getSportKey, setSportKey } from '../../utils/storage'
import Circles from './components/Circles'
import Forum from './components/Forum'
import Headlines from './components/Headlines'
import Matches from './components/Matches'
import Squads from './components/Squads'
import TabErrorBoundary from './components/TabErrorBoundary'
import './index.scss'

export default function Plaza() {
  const [sport, setSport] = useState<Sport>(() => {
    const key = getSportKey()
    return SPORTS.find(item => item.key === key) || DEFAULT_SPORT
  })
  const [city, setCity] = useState(() => getCity())
  const [tab, setTab] = useState(DEFAULT_TAB.key)
  const [sportPanelVisible, setSportPanelVisible] = useState(false)
  const [posts, setPosts] = useState<Post[]>([])
  const [loading, setLoading] = useState(true)
  const [squadPromptVisible, setSquadPromptVisible] = useState(false)
  /** 全局搜索关键词（广场顶部搜索框，各 tab 按自身字段过滤） */
  const [keyword, setKeyword] = useState('')

  const loadPosts = async (sportKey: string, cityName: string) => {
    setLoading(true)
    try {
      setPosts(await fetchPosts(sportKey, cityName))
    } finally {
      setLoading(false)
    }
  }

  // 从城市选择页 / 发帖页 / 详情页返回后刷新
  useDidShow(() => {
    const latestCity = getCity()
    setCity(latestCity)
    loadPosts(sport.key, latestCity)
  })

  const chooseSport = (item: Sport) => {
    setSport(item)
    setSportKey(item.key)
    setSportPanelVisible(false)
    loadPosts(item.key, city)
  }

  const handleLike = (id: string) => {
    if (!ensureLogin('登录后可点赞')) return
    const updated = toggleLike(id)
    if (updated) {
      setPosts(prev => prev.map(item => (item.id === id ? { ...updated } : item)))
    }
  }

  const openCreate = () => {
    if (!ensureLogin('登录后可发帖')) return
    Taro.navigateTo({ url: '/pages/plaza/post/index' })
  }

  const notReady = () =>
    Taro.showToast({ title: '功能开发中，敬请期待', icon: 'none' })

  /** 各 tab 搜索框提示语 */
  const SEARCH_HINTS: Record<string, string> = {
    headline: '搜索热点资讯…',
    forum: '搜索帖子…',
    circle: '搜索圈子…',
    squad: '搜索小队名或小队ID',
    match: '搜索赛事…'
  }

  /** 创建小队：完整弹窗（队名/队徽/可见性/水平），成功后刷新列表 */
  const submitSquad = async (data: {
    name: string
    emoji: string
    visibility: 'public' | 'private'
    level: string
    detail: string
  }) => {
    if (!ensureLogin('登录后可创建小队')) return
    createSquad(data.name, sport.name, city, {
      emoji: data.emoji,
      visibility: data.visibility,
      level: data.level,
      detail: data.detail
    })
    setSquadPromptVisible(false)
    Taro.showToast({ title: '小队创建成功', icon: 'success' })
    setTab('squad')
  }

  /** 专题主题 → CSS 变量，驱动头部渐变、tab 荧光色与内容区强调色 */
  const themeVars = sport.theme
    ? `--sport-gradient: linear-gradient(160deg, ${sport.theme.gradient[0]} 0%, ${sport.theme.gradient[1]} 100%); --sport-accent: ${sport.theme.accent}; --sport-on-accent: ${sport.theme.textOnAccent}; --sport-primary: ${sport.theme.primary}; --sport-soft: ${sport.theme.soft};`
    : ''

  return (
    <View className='plaza' style={themeVars}>
      {/* 头部组合：背景 + 胶囊 + 横向 tab + 搜索框 */}
      <View className='plaza__header'>
        {/* 第一行：左上运动切换，右上地区 */}
        <View className='plaza__bar'>
          <Button className='plaza__switch' onClick={() => setSportPanelVisible(!sportPanelVisible)} aria-label={`当前${sport.name}，切换运动专题`}><AppIcon name='ball' /><Text className='plaza__switch-text'>{sport.name}圈</Text><AppIcon name='down' size='sm' /></Button>
          <Button className='plaza__city' onClick={() => Taro.navigateTo({ url: '/pages/city/index' })}><AppIcon name='pin' size='sm' /><Text className='plaza__city-text'>{city}</Text><AppIcon name='down' size='sm' /></Button>
        </View>

        {/* 第二行：顶级 tab */}
        <ScrollView className='plaza__tabs' scrollX showScrollbar={false}>
          <View className='plaza__tabs-inner'>
            {PLAZA_TABS.map(item => (
              <Button key={item.key} className={`plaza__tab ${item.key === tab ? 'is-active' : ''}`} aria-label={`${item.name}${item.key === tab ? '，已选中' : ''}`} onClick={() => setTab(item.key)}><Text className='plaza__tab-text'>{item.name}</Text></Button>
            ))}
          </View>
        </ScrollView>

        {/* 第三行：搜索框（小队 tab 下可搜索过滤） */}
        <View className='plaza__search'>
          <AppIcon name='search' tone='muted' size='sm' />
          <Input
            className='plaza__search-input'
            placeholder={SEARCH_HINTS[tab] || '搜索…'}
            value={keyword}
            onInput={e => setKeyword(e.detail.value)}
          />
          {keyword && <Button className='ui-icon-button' aria-label='清除搜索' onClick={() => setKeyword('')}><AppIcon name='close' tone='muted' size='sm' /></Button>}
        </View>
      </View>

      {/* 运动切换下拉面板 */}
      {sportPanelVisible && (
        <View className='plaza__mask' onClick={() => setSportPanelVisible(false)}>
          <View className='plaza__panel' onClick={e => e.stopPropagation()}>
            {SPORTS.map(item => (
              <View
                key={item.key}
                className={`plaza__panel-item ${item.key === sport.key ? 'is-active' : ''}`}
                onClick={() => chooseSport(item)}
              >
                <AppIcon name='ball' tone={item.key === sport.key ? 'primary' : 'muted'} />
                <Text className='plaza__panel-text'>{item.name}</Text>
                {item.key === sport.key && <Text className='plaza__panel-check'>✓</Text>}
              </View>
            ))}
          </View>
        </View>
      )}

      {/* tab 内容区：错误边界隔离，单 tab 出错不影响整页 */}
      <View className='plaza__body'>
        <TabErrorBoundary>
          {tab === 'headline' && <Headlines sport={sport} keyword={keyword} onTapItem={notReady} />}
          {tab === 'forum' && (
            <Forum
              sport={sport}
              city={city}
              posts={posts}
              loading={loading}
              keyword={keyword}
              onLike={handleLike}
            />
          )}
          {tab === 'circle' && <Circles sport={sport} keyword={keyword} />}
          {tab === 'squad' && (
            <Squads
              sport={sport}
              city={city}
              keyword={keyword}
              onCreateSquad={() => setSquadPromptVisible(true)}
            />
          )}
          {tab === 'match' && <Matches sport={sport} city={city} keyword={keyword} />}
        </TabErrorBoundary>
      </View>

      {/* 发帖浮动按钮：仅论坛 tab 展示 */}
      {tab === 'forum' && (
        <Button className='plaza__fab' aria-label='发布帖子' onClick={openCreate}><AppIcon name='edit' tone='white' /><Text>发帖</Text></Button>
      )}

      <CreateSquadModal
        visible={squadPromptVisible}
        onCancel={() => setSquadPromptVisible(false)}
        onConfirm={submitSquad}
      />

      <TabBar current='plaza' />
    </View>
  )
}
