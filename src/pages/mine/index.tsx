import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Image, Text, View } from '@tarojs/components'
import AppIcon, { IconName } from '../../components/AppIcon'

import type { UserProfile } from '../../types/user'
import TabBar from '../../components/TabBar'
import { getMyStats } from '../../services/plaza'
import { getRatingApplication } from '../../services/rating'
import { ensureLogin } from '../../utils/auth'
import { getCompleteness } from '../../utils/profile'
import { getProfile, isLoggedIn } from '../../utils/storage'
import './index.scss'

interface Menu {
  icon: IconName
  group: string
  title: string
  desc: string
  /** 图标软底颜色 */
  soft: string
  url?: string
  /** 是否需要登录才能进入 */
  auth?: boolean
}

const MENUS: Menu[] = [
  { icon: 'trophy', group: '训练档案', title: '我的评分', desc: '评分认证 / 申请记录', soft: '#e8f1f9', url: '/pages/rating/apply/index', auth: true },
  { icon: 'edit', group: '社区与设置', title: '我的帖子', desc: '我在广场发布的内容', soft: '#e8f5e9', url: '/pages/mine/posts/index', auth: true },
  { icon: 'court', group: '训练档案', title: '比赛记录', desc: '个人战绩 / 赛后复盘', soft: '#fef5e7', url: '/pages/mine/matches/index', auth: true },
  { icon: 'book', group: '训练档案', title: '学习视频集合', desc: '正手 / 反手 / 发球…', soft: '#fdebf0', url: '/pages/video/index' },
  { icon: 'bell', group: '社区与设置', title: '打球提醒', desc: '训练日程 / 站内提醒', soft: '#f0f0f0', url: '/pages/reminder/index', auth: true },
  { icon: 'settings', group: '社区与设置', title: '设置', desc: '账号与安全 / 隐私 / 缓存', soft: '#f0eafb', url: '/pages/mine/settings/index' }
]

export default function Mine() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [stats, setStats] = useState({ posts: 0, likes: 0, comments: 0 })
  const [ratingStatus, setRatingStatus] = useState('')

  // 每次进入页面刷新登录态与数据（登录页 / 资料页 / 设置页返回后同步）
  useDidShow(() => {
    const logged = isLoggedIn()
    setLoggedIn(logged)
    setProfile(getProfile())
    setStats(logged ? getMyStats() : { posts: 0, likes: 0, comments: 0 })
    setRatingStatus(logged ? getRatingApplication()?.status || '' : '')
  })

  const { percent } = getCompleteness(profile)

  const goEdit = () => {
    if (!ensureLogin('登录后可完善资料')) return
    Taro.navigateTo({ url: '/pages/profile/edit/index' })
  }

  const handleMenu = (menu: Menu) => {
    if (!menu.url) {
      Taro.showToast({ title: '功能开发中，敬请期待', icon: 'none' })
      return
    }
    if (menu.auth && !ensureLogin(`登录后可使用「${menu.title}」`)) return
    Taro.navigateTo({ url: menu.url })
  }

  return (
    <View className='mine'>
      <View className='mine__heading'><Text>我的</Text><Button className='ui-icon-button' aria-label='打开设置' onClick={() => Taro.navigateTo({ url: '/pages/mine/settings/index' })}><AppIcon name='settings' /></Button></View>
      {/* 用户信息卡片 */}
      <View className='mine__header'>
        {loggedIn ? (
          <View>
            <View className='mine__user' onClick={goEdit}>
              {profile?.avatar ? (
                <Image className='mine__avatar' src={profile.avatar} mode='aspectFill' />
              ) : (
                <View className='mine__avatar mine__avatar--empty'><AppIcon name='user' size='lg' /></View>
              )}
              <View className='mine__info'>
                <View className='mine__nickname'>{profile?.nickname || '待完善资料'}</View>
                <View className='mine__meta'>
                  {profile?.ntrp ? (
                    <Text className='mine__ntrp'>NTRP {profile.ntrp}（自评）</Text>
                  ) : (
                    '未评分'
                  )}
                  {profile?.region?.length ? ` · ${profile.region[1] || profile.region[0]}` : ''}
                </View>
              </View>
              <Text className='mine__edit'>编辑资料 ›</Text>
            </View>

            {/* 资料标签 */}
            {profile && (profile.years || profile.hand || profile.backhand) && (
              <View className='mine__chips'>
                {profile.years && <Text className='mine__chip'>球龄 {profile.years}</Text>}
                {profile.hand && <Text className='mine__chip'>{profile.hand}</Text>}
                {profile.backhand && <Text className='mine__chip'>{profile.backhand}</Text>}
              </View>
            )}

            {/* 资料完善度未满时提示补全 */}
            {percent < 100 && (
              <View className='mine__complete' onClick={goEdit}>
                资料完善度 {percent}%，补全后可申请评分与约球 ›
              </View>
            )}

            {/* 数据统计 */}
            <View className='mine__stats'>
              <View className='mine__stat'>
                <Text className='mine__stat-num'>{stats.posts}</Text>
                <Text className='mine__stat-label'>发帖</Text>
              </View>
              <View className='mine__stat'>
                <Text className='mine__stat-num'>{stats.likes}</Text>
                <Text className='mine__stat-label'>获赞</Text>
              </View>
              <View className='mine__stat'>
                <Text className='mine__stat-num'>{stats.comments}</Text>
                <Text className='mine__stat-label'>收到评论</Text>
              </View>
            </View>
          </View>
        ) : (
          <View
            className='mine__user'
            onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}
          >
            <View className='mine__avatar mine__avatar--empty'><AppIcon name='user' size='lg' /></View>
            <View className='mine__info'>
              <View className='mine__nickname'>点击登录</View>
              <View className='mine__meta'>登录后可评分、记录成长、约球</View>
            </View>
            <Text className='mine__edit'>›</Text>
          </View>
        )}
      </View>

      {/* 功能菜单 */}
      {['训练档案', '社区与设置'].map(group => <View key={group} className='mine__group'>
      <Text className='mine__group-title'>{group}</Text>
      <View className='mine__menus'>
        {MENUS.filter(menu => menu.group === group).map(menu => (
          <Button key={menu.title} className='mine__menu' onClick={() => handleMenu(menu)}>
            <View className='mine__menu-icon'><AppIcon name={menu.icon} /></View>
            <View className='mine__menu-body'>
              <Text className='mine__menu-title'>{menu.title}</Text>
              <Text className='mine__menu-desc'>{menu.desc}</Text>
            </View>
            {menu.title === '我的评分' && ratingStatus && (
              <Text className='mine__menu-badge'>{ratingStatus}</Text>
            )}
            {menu.title === '我的帖子' && stats.posts > 0 && (
              <Text className='mine__menu-count'>{stats.posts}</Text>
            )}
            <AppIcon name='chevron' tone='muted' size='sm' />
          </Button>
        ))}
      </View>
      </View>)}

      <TabBar current='mine' />
    </View>
  )
}
