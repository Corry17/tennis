import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Checkbox, Text, View } from '@tarojs/components'

import { login } from '../../services/auth'
import { goTab } from '../../utils/nav'
import './index.scss'
import NavBar from '../../components/NavBar'

const IS_ALIPAY = process.env.TARO_ENV === 'alipay'

/** TabBar 页需用 redirectTo 跳转，普通页用 navigateTo */
const TAB_PAGES = [
  '/pages/plaza/index',
  '/pages/growth/index',
  '/pages/index/index',
  '/pages/mine/index',
  '/pages/meetup/index'
]

export default function Login() {
  const router = useRouter()
  /** 来源页路径，登录成功后回跳 */
  const redirect = decodeURIComponent(router.params.redirect || '')
  const [agreed, setAgreed] = useState(false)
  const [loading, setLoading] = useState(false)

  const goAfterLogin = (profileCompleted: boolean) => {
    // 资料未完善优先引导补全，完善后再回到来源页
    if (!profileCompleted) {
      const query = redirect ? `?redirect=${encodeURIComponent(redirect)}` : ''
      Taro.redirectTo({ url: `/pages/profile/edit/index${query}` })
      return
    }
    if (!redirect) {
      goTab('/pages/mine/index')
      return
    }
    const path = redirect.split('?')[0]
    if (TAB_PAGES.includes(path)) {
      goTab(redirect)
    } else {
      Taro.redirectTo({ url: redirect })
    }
  }

  const handleLogin = async () => {
    if (!agreed) {
      Taro.showToast({ title: '请先阅读并同意协议', icon: 'none' })
      return
    }
    setLoading(true)
    try {
      const result = await login()
      Taro.showToast({ title: '登录成功', icon: 'success' })
      setTimeout(() => goAfterLogin(result.profileCompleted), 600)
    } catch (err) {
      console.error('[login] failed', err)
      Taro.showToast({ title: '登录失败，请重试', icon: 'none' })
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
      <NavBar title='登录' />
    <View className='login'>
      <View className='login__hero'>
        <View className='login__logo'>🎾</View>
        <View className='login__title'>网球圈</View>
        <View className='login__slogan'>评分定级 · 成长记录 · 同城约球</View>
      </View>

      <View className='login__benefits'>
        <View className='login__benefit'>📋 申请 NTRP 评分认证</View>
        <View className='login__benefit'>📈 记录成长与 AI 动作分析</View>
        <View className='login__benefit'>🤝 同城约球与球友聊天</View>
      </View>

      <View className='login__actions'>
        <Button
          className='btn-primary login__btn'
          loading={loading}
          onClick={handleLogin}
        >
          {IS_ALIPAY ? '支付宝一键登录' : '微信一键登录'}
        </Button>
        <Button
          className='login__btn login__btn--ghost'
          onClick={() => goTab('/pages/plaza/index')}
        >
          先逛逛
        </Button>
      </View>

      <View className='login__agreement' onClick={() => setAgreed(!agreed)}>
        <Checkbox className='login__checkbox' value='agree' checked={agreed} />
        <Text className='login__agreement-text'>
          已阅读并同意
          <Text
            className='login__link'
            onClick={e => {
              e.stopPropagation()
              Taro.showToast({ title: '协议内容待补充', icon: 'none' })
            }}
          >
            《用户协议》
          </Text>
          和
          <Text
            className='login__link'
            onClick={e => {
              e.stopPropagation()
              Taro.showToast({ title: '协议内容待补充', icon: 'none' })
            }}
          >
            《隐私政策》
          </Text>
        </Text>
      </View>
    </View>
  </>
  )
}