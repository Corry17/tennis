import { PropsWithChildren, useEffect, useRef } from 'react'
import Taro, { useDidHide, useDidShow, useLaunch } from '@tarojs/taro'
import { acknowledgeReminder, getDueReminders } from './services/reminders'
import { goTab } from './utils/nav'

import './app.scss'

function App({ children }: PropsWithChildren<any>) {
  useLaunch(() => {
    console.log(`[App] launched, platform: ${process.env.TARO_ENV}`)
  })

  const timer = useRef<ReturnType<typeof setInterval>>()
  const displaying = useRef(false)
  const foreground = useRef(false)
  const checkReminder = async () => {
    if (displaying.current || !foreground.current) return
    const due = getDueReminders()[0]
    if (!due) return
    displaying.current = true
    try {
      const result = await Taro.showModal({ title: '打球提醒', content: due.message, confirmText: '去打卡', cancelText: '知道了' })
      acknowledgeReminder(due.id, due.nextAt)
      if (result.confirm) goTab('/pages/growth/index')
    } catch (error) {
      console.warn('[reminder] 站内提醒未确认', error)
    } finally { displaying.current = false }
  }
  useDidShow(() => {
    foreground.current = true
    if (timer.current) clearInterval(timer.current)
    timer.current = setInterval(checkReminder, 30000)
    void checkReminder()
  })
  useDidHide(() => {
    foreground.current = false
    if (timer.current) clearInterval(timer.current)
  })
  useEffect(() => () => { if (timer.current) clearInterval(timer.current) }, [])

  // children 为页面内容
  return children
}

export default App
