import { useRef, useState } from 'react'
import Taro, { useDidHide, useDidShow } from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'

import TabBar from '../../components/TabBar'
import { goTab } from '../../utils/nav'
import AppIcon, { IconName } from '../../components/AppIcon'
import { buildHomeOverview, fetchHomeOverview } from '../../services/homeOverview'
import { getCity, getProfile, isLoggedIn } from '../../utils/storage'
import { ensureLogin } from '../../utils/auth'
import './index.scss'

/** 首页：功能模块入口（图标软底颜色，网球主题内按功能区分） */
const ENTRIES: { icon: IconName; title: string; url: string; tab?: boolean }[] = [
  { icon: 'target', title: '球技分析', url: '/pages/analysis/index' },
  { icon: 'folder', title: '素材库', url: '/pages/library/index' },
  { icon: 'court', title: '找球场', url: '/pages/court/index' },
  { icon: 'trophy', title: '评分认证', url: '/pages/rating/apply/index' }
]
const dateLabel = (time: number) => new Date(time).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false })

export default function Index() {
  const [overview, setOverview] = useState(() => buildHomeOverview({ loggedIn: false }))
  const [loggedIn, setLoggedIn] = useState(isLoggedIn)
  const [nickname, setNickname] = useState('')
  const [city, setCity] = useState(getCity)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const request = useRef(0)
  const load = async () => {
    const version = ++request.current
    const logged = isLoggedIn()
    setLoggedIn(logged); setNickname(logged ? getProfile()?.nickname || '球友' : ''); setCity(getCity())
    setOverview(buildHomeOverview({ loggedIn: false })); setLoading(true); setError('')
    try {
      const result = await fetchHomeOverview()
      if (version === request.current) setOverview(result)
    } catch { if (version === request.current) setError('暂时无法读取训练记录，点击重试') }
    finally { if (version === request.current) setLoading(false) }
  }
  useDidShow(() => { void load() })
  useDidHide(() => { request.current++ })
  const next = overview.nextMeetup
  const recent = overview.recentLearning
  const pending = overview.pendingApplications + overview.pendingReviews
  const openMeetup = () => goTab(`/pages/meetup/index${next ? `?meetupId=${encodeURIComponent(next.id)}` : ''}`)
  const openLearning = () => Taro.navigateTo({ url: `/pages/video/index${recent ? `?itemId=${encodeURIComponent(recent.id)}` : ''}` })
  const handleTap = (entry: (typeof ENTRIES)[number]) => {
    if (entry.tab) {
      goTab(entry.url!)
    } else {
      Taro.navigateTo({ url: entry.url! })
    }
  }

  return (
    <View className='home'>
      <View className='home__topline'>
        <View className='home__wordmark'><AppIcon name='ball' /><Text>网球圈</Text></View>
        <Button className='ui-text-button' onClick={() => Taro.navigateTo({ url: '/pages/city/index' })}><AppIcon name='pin' size='sm' /><Text>{city}</Text><AppIcon name='down' size='sm' /></Button>
      </View>
      <View className='home__welcome'>
        <View><Text className='home__greeting'>{loggedIn ? `${nickname}，今天也上场。` : '下一次进步，从上场开始。'}</Text><Text className='home__date'>{new Date().toLocaleDateString('zh-CN', { month: 'long', day: 'numeric', weekday: 'long' })}</Text></View>
        <Button className='ui-icon-button home__reminder' aria-label='查看打球提醒' onClick={() => Taro.navigateTo({ url: '/pages/reminder/index' })}><AppIcon name='bell' />{overview.overdueReminders > 0 && <View className='home__dot' />}</Button>
      </View>

      <View className='home__week-panel'>
        <View className='home__section-head'><Text className='home__section-title'>这一周的球场时光</Text><Button className='ui-text-button' onClick={() => goTab('/pages/growth/index')}>日历<AppIcon name='chevron' size='sm' /></Button></View>
        <View className={`home__week ${loading ? 'is-loading' : ''}`}>
          {overview.week.map(day => <View key={day.date} className={`home__day ${day.today ? 'is-today' : ''} ${day.checked ? 'is-checked' : ''}`}>
            <Text className='home__day-label'>{day.label}</Text><View className='home__day-number'>{day.checked ? <AppIcon name='check' tone='white' size='sm' /> : day.day}</View><Text className='home__day-note'>{day.today ? '今天' : day.checked ? '已练' : ' '}</Text>
          </View>)}
        </View>
        <View className='home__week-foot'>
          <Text>{loading ? '正在读取记录…' : loggedIn ? `已上场 ${overview.trainingDays} 天 · ${overview.trainingMinutes} 分钟` : '登录后，记录每一次进步'}</Text>
          <Button className='ui-text-button' onClick={() => { if (ensureLogin('登录后记录训练')) goTab('/pages/growth/index') }}>{loggedIn ? '记一次训练' : '开始记录'}<AppIcon name='plus' size='sm' /></Button>
        </View>
      </View>
      {error && <Button className='home__error' onClick={load}>{error}</Button>}

      <View className='home__next'>
        <View className='home__next-top'><Text className='home__next-caption'>{next ? '下一场约球' : '留一点时间，给球场。'}</Text><AppIcon name='court' tone='white' /></View>
        <Text className='home__next-title'>{next ? next.court : '找一个同频的搭子'}</Text>
        <Text className='home__next-detail'>{next ? `${dateLabel(next.startsAt!)} · ${next.type}` : '从同城约球开始，安排下一次上场。'}</Text>
        <View className='home__next-foot'><Text>{next ? `${next.signed}/${next.slots} 人确认 · ${next.mine ? '我发起的' : '已确认参加'}` : '报名后由发起人确认'}</Text><Button className='home__next-button' onClick={openMeetup}>{next ? '查看安排' : '去约球'}<AppIcon name='chevron' tone='ink' size='sm' /></Button></View>
      </View>
      {pending > 0 && <Button className='home__pending' onClick={() => goTab('/pages/meetup/index?scope=mine')}><AppIcon name='team' size='sm' /><Text>{overview.pendingReviews ? `${overview.pendingReviews} 个报名等你确认` : `${overview.pendingApplications} 个申请等待确认`}</Text><AppIcon name='chevron' size='sm' /></Button>}

      <View className='home__tools'>
        {ENTRIES.map(entry => <Button key={entry.title} className='home__tool' onClick={() => handleTap(entry)}><View className='home__tool-icon'><AppIcon name={entry.icon} /></View><Text>{entry.title}</Text></Button>)}
      </View>

      <View className='home__section-head'><Text className='home__section-title'>{recent?.lastOpenedAt ? '接着上次，继续学' : '我的学习集合'}</Text><Button className='ui-text-button' onClick={() => Taro.navigateTo({ url: '/pages/video/index' })}>全部<AppIcon name='chevron' size='sm' /></Button></View>
      <Button className='home__learning' onClick={openLearning}>
        <View className='home__learning-cover'><AppIcon name={recent?.kind === 'bookmark' ? 'book' : 'play'} size='lg' /></View>
        <View className='home__learning-body'><Text className='home__learning-title'>{recent?.title || '把值得反复看的，留在这里'}</Text><Text className='home__learning-meta'>{recent ? recent.kind === 'bookmark' ? '教程书签 · 查看笔记' : `上次看到 ${Math.floor(recent.position)} 秒 · 继续播放` : '收藏视频、慢放动作、写下训练要点'}</Text></View><AppIcon name='chevron' tone='muted' size='sm' />
      </Button>
      <Button className='home__schedule' onClick={() => Taro.navigateTo({ url: '/pages/reminder/index' })}>
        <AppIcon name='clock' /><View><Text className='home__schedule-title'>{overview.nextReminder ? overview.nextReminder.message : '让上场成为习惯'}</Text><Text className='home__learning-meta'>{overview.nextReminder ? `${overview.overdueReminders ? '待查看' : dateLabel(overview.nextReminder.nextAt)} · 本机站内提醒` : '设置训练日与时间，到时打开应用提醒你'}</Text></View><AppIcon name='chevron' size='sm' />
      </Button>

      <TabBar current='home' />
    </View>
  )
}
