import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import TabBar from '../../components/TabBar'
import CheckInModal from './components/CheckInModal'
import {
  CalendarResult,
  fetchCalendar,
  fetchWeeklyReport,
  removeCheckIn,
  toDateStr,
  WeeklyReport
} from '../../services/growth'
import { ensureLogin } from '../../utils/auth'
import { isLoggedIn } from '../../utils/storage'
import './index.scss'

const WEEK_LABELS = ['一', '二', '三', '四', '五', '六', '日']

/** 成长记录：用日历看哪些天打了球，配每周 AI 周报 */
export default function Growth() {
  const [loggedIn, setLoggedIn] = useState(false)
  const [cursor, setCursor] = useState(() => new Date())
  const [calendar, setCalendar] = useState<CalendarResult | null>(null)
  const [report, setReport] = useState<WeeklyReport | null>(null)
  const [editingDate, setEditingDate] = useState('')

  const monthKey = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, '0')}`

  const load = async () => {
    if (!isLoggedIn()) {
      setLoggedIn(false)
      return
    }
    setLoggedIn(true)
    const [cal, rep] = await Promise.all([
      fetchCalendar(monthKey),
      fetchWeeklyReport()
    ])
    setCalendar(cal)
    setReport(rep)
  }

  useDidShow(load)

  const shiftMonth = async (delta: number) => {
    const next = new Date(cursor)
    next.setMonth(next.getMonth() + delta)
    setCursor(next)
    const key = `${next.getFullYear()}-${String(next.getMonth() + 1).padStart(2, '0')}`
    setCalendar(await fetchCalendar(key))
  }

  /** 生成日历网格：首行按周一对齐补空格 */
  const buildGrid = () => {
    const year = cursor.getFullYear()
    const month = cursor.getMonth()
    const firstDay = new Date(year, month, 1)
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    // getDay(): 0=周日，转成「周一为第 0 列」
    const offset = (firstDay.getDay() + 6) % 7

    const cells: (string | null)[] = Array(offset).fill(null)
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(toDateStr(new Date(year, month, d)))
    }
    return cells
  }

  const checkedSet = new Set((calendar?.days || []).map(item => item.date))
  const todayStr = toDateStr(new Date())

  const handleDayTap = (dateStr: string) => {
    if (!ensureLogin('登录后可记录打球')) return
    // 未来日期不允许打卡
    if (dateStr > todayStr) {
      Taro.showToast({ title: '还没到那一天呢', icon: 'none' })
      return
    }
    if (checkedSet.has(dateStr)) {
      const record = calendar?.days.find(item => item.date === dateStr)
      Taro.showActionSheet({
        itemList: ['修改记录', '取消打卡'],
        success: async res => {
          if (res.tapIndex === 0) {
            setEditingDate(dateStr)
          } else {
            await removeCheckIn(dateStr)
            Taro.showToast({ title: '已取消打卡', icon: 'success' })
            load()
          }
        },
        fail: () => undefined
      })
      void record
      return
    }
    setEditingDate(dateStr)
  }

  if (!loggedIn) {
    return (
      <View className='page'>
        <View className='growth__guest'>
          <Text className='growth__guest-icon'>📅</Text>
          <Text className='growth__guest-title'>成长记录</Text>
          <Text className='growth__guest-desc'>
            用日历记录每次打球，每周自动生成成长周报
          </Text>
          <View
            className='growth__guest-btn'
            onClick={() => Taro.navigateTo({ url: '/pages/login/index' })}
          >
            登录后开始记录
          </View>
        </View>
        <TabBar current='growth' />
      </View>
    )
  }

  return (
    <View className='page growth'>
      {/* 月度统计 */}
      <View className='growth__stats'>
        <View className='growth__stat'>
          <Text className='growth__stat-num'>{calendar?.sessions ?? 0}</Text>
          <Text className='growth__stat-label'>本月打球</Text>
        </View>
        <View className='growth__stat'>
          <Text className='growth__stat-num'>
            {Math.round((calendar?.totalMinutes ?? 0) / 60)}
          </Text>
          <Text className='growth__stat-label'>本月小时</Text>
        </View>
        <View className='growth__stat'>
          <Text className='growth__stat-num'>{calendar?.streak ?? 0}</Text>
          <Text className='growth__stat-label'>连续天数</Text>
        </View>
      </View>

      {/* 日历 */}
      <View className='growth__card'>
        <View className='cal__head'>
          <Text className='cal__nav' onClick={() => shiftMonth(-1)}>‹</Text>
          <Text className='cal__title'>{monthKey}</Text>
          <Text className='cal__nav' onClick={() => shiftMonth(1)}>›</Text>
        </View>

        <View className='cal__week'>
          {WEEK_LABELS.map(label => (
            <Text key={label} className='cal__week-label'>{label}</Text>
          ))}
        </View>

        <View className='cal__grid'>
          {buildGrid().map((dateStr, index) => {
            if (!dateStr) {
              return <View key={`blank-${index}`} className='cal__cell' />
            }
            const day = Number(dateStr.slice(-2))
            const checked = checkedSet.has(dateStr)
            const isToday = dateStr === todayStr
            return (
              <View
                key={dateStr}
                className='cal__cell'
                onClick={() => handleDayTap(dateStr)}
              >
                <View
                  className={`cal__day ${checked ? 'is-checked' : ''} ${
                    isToday ? 'is-today' : ''
                  }`}
                >
                  {checked ? '🎾' : day}
                </View>
              </View>
            )
          })}
        </View>

        <Text className='cal__hint'>点日期补记或取消打卡，🎾 表示当天打了球</Text>
      </View>

      {/* 本周周报 */}
      <View className='growth__section'>本周周报</View>
      <View className='growth__card'>
        {report ? (
          <View>
            <Text className='wr__summary'>{report.summary}</Text>

            <View className='wr__metrics'>
              <View className='wr__metric'>
                <Text className='wr__metric-num'>{report.sessions}</Text>
                <Text className='wr__metric-label'>打球次数</Text>
              </View>
              <View className='wr__metric'>
                <Text className='wr__metric-num'>{report.minutes}</Text>
                <Text className='wr__metric-label'>分钟</Text>
              </View>
              <View className='wr__metric'>
                <Text className='wr__metric-num'>{report.analyses}</Text>
                <Text className='wr__metric-label'>分析次数</Text>
              </View>
              <View className='wr__metric'>
                <Text
                  className={`wr__metric-num ${
                    report.sessionDiff >= 0 ? 'is-up' : 'is-down'
                  }`}
                >
                  {report.sessionDiff >= 0 ? '+' : ''}
                  {report.sessionDiff}
                </Text>
                <Text className='wr__metric-label'>较上周</Text>
              </View>
            </View>

            {report.issues.length > 0 && (
              <View className='wr__block'>
                <Text className='wr__block-title'>本周高频问题</Text>
                {report.issues.map(text => (
                  <Text key={text} className='wr__item'>· {text}</Text>
                ))}
              </View>
            )}

            {report.advice.length > 0 && (
              <View className='wr__block'>
                <Text className='wr__block-title'>下周建议</Text>
                {report.advice.map(text => (
                  <Text key={text} className='wr__item'>· {text}</Text>
                ))}
              </View>
            )}
          </View>
        ) : (
          <Text className='wr__loading'>周报生成中…</Text>
        )}
      </View>

      <CheckInModal
        visible={!!editingDate}
        date={editingDate}
        defaults={calendar?.days.find(item => item.date === editingDate)}
        onCancel={() => setEditingDate('')}
        onSaved={() => {
          setEditingDate('')
          load()
        }}
      />

      <TabBar current='growth' />
    </View>
  )
}
