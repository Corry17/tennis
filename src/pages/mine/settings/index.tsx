import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'

import { deleteAccount, logout } from '../../../services/auth'
import { SPORTS } from '../../../constants/plaza'
import { goTab } from '../../../utils/nav'
import {
  getSession,
  getSportKey,
  isLoggedIn,
  Session,
  setSportKey
} from '../../../utils/storage'
import './index.scss'
import NavBar from '../../../components/NavBar'

const PLATFORM_NAME: Record<string, string> = {
  weapp: '微信',
  alipay: '支付宝',
  h5: '浏览器预览'
}

export default function Settings() {
  const [session, setSession] = useState<Session | null>(null)
  const [loggedIn, setLoggedIn] = useState(false)
  const [sportKey, setSportKeyState] = useState(() => getSportKey())

  useDidShow(() => {
    setSession(getSession())
    setLoggedIn(isLoggedIn())
    setSportKeyState(getSportKey())
  })

  const notReady = () =>
    Taro.showToast({ title: '功能开发中，敬请期待', icon: 'none' })

  /** 默认专题：选择后写入缓存，广场每次进入都从该专题开始 */
  const handleChooseSport = () => {
    const current = SPORTS.find(item => item.key === sportKey)
    Taro.showActionSheet({
      itemList: SPORTS.map(item => `${item.icon} ${item.name}`),
      success: res => {
        const next = SPORTS[res.tapIndex]
        if (!next) return
        setSportKey(next.key)
        setSportKeyState(next.key)
        Taro.showToast({
          title: `已设为默认「${next.name}」专题`,
          icon: 'none'
        })
      },
      fail: () => undefined
    })
    void current
  }

  const handleClearCache = () => {
    Taro.showModal({
      title: '清除缓存',
      content: '将清除本地浏览数据（不影响登录状态与个人资料），确定继续吗？',
      success: res => {
        if (!res.confirm) return
        // 仅清理内容缓存，保留会话与资料
        Taro.removeStorageSync('tennis_plaza_posts')
        Taro.showToast({ title: '缓存已清除', icon: 'success' })
      }
    })
  }

  const handleLogout = () => {
    Taro.showModal({
      title: '退出登录',
      content: '确定要退出登录吗？',
      success: async res => {
        if (!res.confirm) return
        await logout()
        Taro.showToast({ title: '已退出登录', icon: 'success' })
        setTimeout(() => goTab('/pages/mine/index'), 600)
      }
    })
  }

  /** 账号注销：二次确认后清空本地全部数据（需求文档 3 非功能需求） */
  const handleDeleteAccount = () => {
    Taro.showModal({
      title: '注销账号',
      content: '注销后将删除你的资料、帖子与全部本地数据，且不可恢复。确定继续吗？',
      confirmText: '继续',
      confirmColor: '#E53935',
      success: res => {
        if (!res.confirm) return
        Taro.showModal({
          title: '再次确认',
          content: '这是最后一次确认，点击「确认注销」将立即删除数据。',
          confirmText: '确认注销',
          confirmColor: '#E53935',
          success: async second => {
            if (!second.confirm) return
            await deleteAccount()
            Taro.showToast({ title: '账号已注销', icon: 'success' })
            setTimeout(() => goTab('/pages/plaza/index'), 800)
          }
        })
      }
    })
  }

  return (
    <>
      <NavBar title='设置' />
    <View className='settings'>
      {/* 账号信息 */}
      <View className='settings__group'>
        <View className='settings__group-title'>账号</View>
        <View className='settings__row'>
          <Text className='settings__label'>登录状态</Text>
          <Text className='settings__value'>{loggedIn ? '已登录' : '未登录'}</Text>
        </View>
        {session && (
          <View>
            <View className='settings__row'>
              <Text className='settings__label'>登录方式</Text>
              <Text className='settings__value'>
                {PLATFORM_NAME[session.platform] || session.platform}
              </Text>
            </View>
            <View className='settings__row'>
              <Text className='settings__label'>登录时间</Text>
              <Text className='settings__value'>
                {new Date(session.loginAt).toLocaleString()}
              </Text>
            </View>
            <View className='settings__row'>
              <Text className='settings__label'>有效期至</Text>
              <Text className='settings__value'>
                {new Date(session.expireAt).toLocaleDateString()}
              </Text>
            </View>
          </View>
        )}
      </View>

      {/* 隐私与通用 */}
      <View className='settings__group'>
        <View className='settings__group-title'>偏好设置</View>
        <View className='settings__row settings__row--link' onClick={handleChooseSport}>
          <Text className='settings__label'>默认专题</Text>
          <Text className='settings__sport'>
            {SPORTS.find(item => item.key === sportKey)?.icon}{' '}
            {SPORTS.find(item => item.key === sportKey)?.name || '网球'}
          </Text>
          <Text className='settings__arrow'>›</Text>
        </View>
        <View className='settings__group-title'>隐私与通用</View>
        <View className='settings__row settings__row--link' onClick={() => Taro.navigateTo({ url: '/pages/reminder/index' })}>
          <Text className='settings__label'>打球提醒与通知</Text>
          <Text className='settings__arrow'>›</Text>
        </View>
        <View className='settings__row settings__row--link' onClick={notReady}>
          <Text className='settings__label'>隐私设置</Text>
          <Text className='settings__arrow'>›</Text>
        </View>
        <View className='settings__row settings__row--link' onClick={notReady}>
          <Text className='settings__label'>用户协议与隐私政策</Text>
          <Text className='settings__arrow'>›</Text>
        </View>
        <View className='settings__row settings__row--link' onClick={handleClearCache}>
          <Text className='settings__label'>清除缓存</Text>
          <Text className='settings__arrow'>›</Text>
        </View>
        <View className='settings__row'>
          <Text className='settings__label'>当前版本</Text>
          <Text className='settings__value'>v0.1.0（原型）</Text>
        </View>
      </View>

      {/* 危险操作 */}
      {loggedIn && (
        <View className='settings__actions'>
          <Button className='settings__btn' onClick={handleLogout}>
            退出登录
          </Button>
          <Text className='settings__danger' onClick={handleDeleteAccount}>
            注销账号并删除数据
          </Text>
        </View>
      )}
    </View>
  </>
  )
}