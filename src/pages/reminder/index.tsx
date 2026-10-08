import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Input, Picker, Switch, Text, View } from '@tarojs/components'
import NavBar from '../../components/NavBar'
import AppIcon from '../../components/AppIcon'
import ScopeNotice from '../../components/ScopeNotice'
import { deleteReminder, getReminders, localDate, Reminder, ReminderRule, saveReminder, toggleReminder } from '../../services/reminders'
import { ensureLogin } from '../../utils/auth'
import { isLoggedIn } from '../../utils/storage'
import './index.scss'

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
const MODES: { key: ReminderRule['frequency']; label: string }[] = [
  { key: 'daily', label: '每天' }, { key: 'weekly', label: '每周指定日' }, { key: 'interval', label: '每N天' }
]
const defaults = (): ReminderRule => ({ frequency: 'weekly', weekdays: [2, 4, 6], intervalDays: 2, time: '19:00', startDate: localDate(), message: '要打球啦！记得带球拍和水。', enabled: true })

export default function Reminders() {
  const [list, setList] = useState<Reminder[]>([])
  const [form, setForm] = useState<ReminderRule | null>(null)
  const [editingId, setEditingId] = useState<string>()
  const [error, setError] = useState('')
  const refresh = () => setList(isLoggedIn() ? getReminders() : [])
  useDidShow(refresh)
  const act = (fn: () => void) => {
    if (!ensureLogin('登录后设置打球提醒')) return
    setError('')
    try { fn(); refresh() } catch (err) { setError(err instanceof Error ? err.message : '保存失败，请重试') }
  }
  const open = (item?: Reminder) => {
    if (!ensureLogin('登录后设置打球提醒')) return
    setError(''); setEditingId(item?.id); setForm(item ? { ...item } : defaults())
  }

  return <View className='reminder-page'>
    <NavBar title='打球提醒' />
    <View className='biz-body'>
      <View className='reminder-heading'><View><Text className='biz-title'>为球场，留个时间。</Text><Text className='biz-note'>按自己的节奏，规律上场</Text></View><Button className='biz-button' onClick={() => open()}><AppIcon name='plus' tone='white' size='sm' />新建提醒</Button></View>
      <ScopeNotice summary='站内提醒 · 不发送后台通知' detail='在应用前台或下次打开时提示。后台订阅推送尚未接入，关闭小程序后不会发送系统通知。' />
      {error && !form && <Text className='biz-error'>{error}</Text>}
      {!list.length && <View className='reminder-empty'><AppIcon name='calendar' size='lg' /><Text className='biz-title'>还没安排训练日</Text><Text className='biz-note'>选择习惯上场的星期和时间，给自己一个提醒。</Text></View>}
      {list.map(item => <View key={item.id} className='biz-section reminder-card'>
        <View className='biz-row biz-row--between'>
          <Text className='reminder-time'>{item.time}</Text>
          <Switch checked={item.enabled} color='#14532d' aria-label={`${item.time}提醒，${item.enabled ? '已启用' : '已暂停'}`} onChange={e => act(() => toggleReminder(item.id, e.detail.value))} />
        </View>
        <Text className='biz-note'>{item.frequency === 'weekly' ? item.weekdays.map(d => WEEK[d]).join('、') : item.frequency === 'interval' ? `每${item.intervalDays}天` : '每天'} · {item.enabled ? '已启用' : '已暂停'}</Text>
        <Text className='biz-note'>{item.message}</Text>
        {item.enabled && <Text className='biz-meta'>下次：{new Date(item.nextAt).toLocaleString()}</Text>}
        <View className='biz-row'>
          <Button className='ui-text-button' onClick={() => open(item)}><AppIcon name='edit' size='sm' />编辑提醒</Button>
          <Button className='ui-text-button reminder-delete' onClick={async () => {
            const result = await Taro.showModal({ title: '删除提醒', content: '删除后不会再收到这条站内提醒。' })
            if (result.confirm) act(() => deleteReminder(item.id))
          }}>删除</Button>
        </View>
      </View>)}
    </View>
    {form && <View className='biz-sheet'><View className='biz-sheet__panel'>
      <Text className='biz-title'>{editingId ? '编辑提醒' : '新建提醒'}</Text>
      <Text className='biz-label'>重复频率</Text>
      <View className='biz-row'>{MODES.map(mode => <Button key={mode.key} className={`biz-chip ${form.frequency === mode.key ? 'is-selected' : ''}`} onClick={() => setForm({ ...form, frequency: mode.key })}>{mode.label}</Button>)}</View>
      {form.frequency === 'weekly' && <View className='biz-row'>{[1, 2, 3, 4, 5, 6, 0].map(d => <Button key={d} className={`biz-chip ${form.weekdays.includes(d) ? 'is-selected' : ''}`} onClick={() => setForm({ ...form, weekdays: form.weekdays.includes(d) ? form.weekdays.filter(v => v !== d) : [...form.weekdays, d] })}>{WEEK[d]}</Button>)}</View>}
      {form.frequency === 'interval' && <><Text className='biz-label'>间隔天数（1～30）</Text><Input className='biz-input' type='number' value={String(form.intervalDays || '')} onInput={e => setForm({ ...form, intervalDays: Number(e.detail.value) })} /></>}
      <Text className='biz-label'>开始日期</Text><Picker mode='date' value={form.startDate} onChange={e => setForm({ ...form, startDate: e.detail.value })}><View className='biz-input'>{form.startDate}</View></Picker>
      <Text className='biz-label'>提醒时间</Text><Picker mode='time' value={form.time} onChange={e => setForm({ ...form, time: e.detail.value })}><View className='biz-input'>{form.time}</View></Picker>
      <Text className='biz-label'>提醒文案</Text><Input className='biz-input' maxlength={60} value={form.message} onInput={e => setForm({ ...form, message: e.detail.value })} />
      {error && <Text className='biz-error'>{error}</Text>}
      <View className='biz-row'><Button className='biz-button biz-button--secondary' onClick={() => setForm(null)}>取消</Button><Button className='biz-button' onClick={() => act(() => { saveReminder(form, editingId); setForm(null) })}>保存提醒</Button></View>
    </View></View>}
  </View>
}
