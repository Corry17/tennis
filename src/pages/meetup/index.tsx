import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Button, Input, Picker, ScrollView, Text, View } from '@tarojs/components'

import TabBar from '../../components/TabBar'
import AppIcon from '../../components/AppIcon'
import ScopeNotice from '../../components/ScopeNotice'
import { cancelMeetup, createMeetup, getMeetupFilters, getMeetups, reviewMeetupApplication, sendMeetupMessage, toggleMeetupJoin } from '../../services/meetup'
import { getCity } from '../../utils/storage'
import { ensureLogin } from '../../utils/auth'
import { localDate } from '../../services/reminders'
import './index.scss'

const defaultForm = () => ({ sport: '网球', court: '', date: localDate(new Date(Date.now() + 86400000)), startTime: '18:00', endTime: '20:00', type: '单打', level: '', slots: '4', desc: '', fee: 'AA' })

export default function Meetup() {
  const router = useRouter()
  const [sportFilter, setSportFilter] = useState('网球')
  const [city, setCity] = useState(getCity)
  const [all, setAll] = useState(() => getMeetups('全部'))
  const [scope, setScope] = useState(router.params.scope === 'mine' || router.params.meetupId ? 'mine' : 'open')
  const [dateFilter, setDateFilter] = useState('')
  const [showCreate, setShowCreate] = useState(false)
  const [form, setForm] = useState(defaultForm)
  const [selectedId, setSelectedId] = useState(router.params.meetupId || '')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const filters = getMeetupFilters()
  const selected = all.find(item => item.id === selectedId)
  const meetups = all.filter(item => (sportFilter === '全部' || item.sport === sportFilter) && item.city === city &&
    (!dateFilter || item.time.startsWith(dateFilter)) && (scope === 'mine' ? item.mine || ['pending', 'confirmed', 'rejected'].includes(item.application || '') : scope === 'open' ? item.status === 'open' : true))
        .sort((a, b) => (a.startsAt || 0) - (b.startsAt || 0))
  const refresh = () => setAll(getMeetups('全部'))
  useDidShow(() => {
    setCity(getCity()); refresh()
    const draft = Taro.getStorageSync('tennis_meetup_court_draft')
    if (draft?.name && draft.city === getCity() && ensureLogin('登录后发起约球')) {
      setForm({ ...defaultForm(), court: draft.name }); setShowCreate(true)
      Taro.removeStorageSync('tennis_meetup_court_draft')
    }
  })
  const act = (fn: () => void) => {
    if (!ensureLogin('登录后参与约球')) return
    setError('')
    try { fn(); refresh() } catch (err) { setError(err instanceof Error ? err.message : '操作失败，请重试') }
  }

  const switchFilter = (key: string) => {
    setSportFilter(key)
    refresh()
  }

  const handleCreate = () => {
    if (!ensureLogin('登录后可发布约球')) return
    setError(''); setForm({ ...defaultForm(), sport: sportFilter === '全部' ? '网球' : sportFilter }); setShowCreate(true)
  }
  const submitCreate = () => act(() => {
    createMeetup({ ...form, city, slots: Number(form.slots) })
    setSportFilter(form.sport); setScope('mine'); setDateFilter(''); setShowCreate(false); setForm(defaultForm())
    Taro.showToast({ title: '约球已保存到本机', icon: 'none' })
  })
  const handleJoin = (id: string) => act(() => {
    const submitted = toggleMeetupJoin(id)
    Taro.showToast({ title: submitted ? '申请已提交，等待确认' : '已撤回报名', icon: 'none' })
  })

  return (
    <View className='mt-page'>
      {/* 头部 + 运动过滤 */}
      <View className='mt-header'>
        <View className='mt-heading'><View><Text className='mt-title'>约一场，打尽兴。</Text><Text className='mt-subtitle'>找到同频球友，一起上场</Text></View><Button className='ui-text-button' onClick={() => Taro.navigateTo({ url: '/pages/city/index' })}><AppIcon name='pin' size='sm' />{city}<AppIcon name='down' size='sm' /></Button></View>
        <View className='mt-scopes'>{[{ key: 'open', name: '找球友' }, { key: 'mine', name: '我的约球' }, { key: 'all', name: '全部记录' }].map(item => <Button key={item.key} className={`mt-scope ${scope === item.key ? 'is-selected' : ''}`} onClick={() => setScope(item.key)}>{item.name}</Button>)}</View>
      </View>

      <View className='mt-controls'>
        <View className='mt-filterbar'>
          <Picker mode='selector' range={filters} value={filters.indexOf(sportFilter)} onChange={e => switchFilter(filters[Number(e.detail.value)])}><View className='ui-text-button'>{sportFilter}<AppIcon name='down' size='sm' /></View></Picker>
          <Picker mode='date' value={dateFilter || localDate()} onChange={e => setDateFilter(e.detail.value)}><View className='ui-text-button'><AppIcon name='calendar' size='sm' />{dateFilter || '不限日期'}</View></Picker>
          {dateFilter && <Button className='ui-icon-button' aria-label='清除日期筛选' onClick={() => setDateFilter('')}><AppIcon name='close' size='sm' /></Button>}
          <Button className='ui-text-button' onClick={() => Taro.navigateTo({ url: '/pages/court/index' })}>找球场<AppIcon name='chevron' size='sm' /></Button>
        </View>
        <ScopeNotice summary='本机演示 · 不会通知真实球友' detail='发布、审核与留言仅保存在此设备，云端约球与实时群聊尚未接入。演示数据不代表真实邀约。' />
        {error && !showCreate && !selected && <Text className='biz-error'>{error}</Text>}
      </View>
      {/* 列表 */}
      <View className='mt-list'>
        {meetups.length === 0 ? (
          <View className='mt-empty'>
            <AppIcon name='team' size='lg' /><Text className='mt-empty-text'>暂时没有匹配的球局</Text>
            <Text className='mt-empty-sub'>换个日期看看，或自己发起一场。</Text><Button className='ui-text-button' onClick={handleCreate}>发起约球<AppIcon name='plus' size='sm' /></Button>
          </View>
        ) : (
          meetups.map(item => {
            const date = item.startsAt ? new Date(item.startsAt) : null
            return (
              <View key={item.id} className='mt-card'>
                <View className='mt-card__top'>
                  <View className='mt-card__date'><Text>{date ? `${date.getMonth() + 1}月` : '日期'}</Text><Text className='mt-card__day'>{date ? date.getDate() : '待定'}</Text></View>
                  <View className='mt-card__main'><View className='mt-card__labels'><Text className='mt-card__sport'>{item.sport} · {item.type}</Text>{item.demo && <Text className='mt-card__demo'>演示</Text>}</View><Text className='mt-card__title'>{item.court}</Text><Text className='mt-card__detail'>{item.time}</Text></View>
                </View>
                <View className='mt-card__facts'><Text>{item.level}</Text><Text>{item.fee || '费用面议'}</Text><Text>{item.signed}/{item.slots} 人确认</Text></View>
                {item.desc && <Text className='mt-card__desc'>{item.desc}</Text>}
                <View className='mt-card__host'><View className='mt-card__avatar'>{item.avatar.slice(0, 1)}</View><Text>{item.author} 发起</Text><Text className='mt-card__state'>{item.mine ? '我发起的' : item.application === 'pending' ? '待确认' : item.application === 'rejected' ? '未通过' : item.joined ? '已确认参加' : `缺 ${Math.max(0, item.slots - item.signed)} 人`}</Text></View>
                <View className='mt-card__actions biz-row'>
                  <Button className='ui-text-button' onClick={() => { setSelectedId(item.id); setError(''); setMessage('') }}>{item.mine ? '管理报名' : '详情与留言'}</Button>
                  {!item.mine && <Button className='biz-button' disabled={item.status === 'cancelled' || (item.startsAt || 0) <= Date.now() || (item.status === 'closed' && !['confirmed', 'pending'].includes(item.application || ''))} onClick={() => handleJoin(item.id)}>
                    {item.status === 'cancelled' ? '已取消' : (item.startsAt || 0) <= Date.now() ? '已截止' : item.application === 'pending' ? '撤回申请' : item.joined ? '取消报名' : item.signed >= item.slots ? '已满员' : '申请报名'}
                  </Button>}
                </View>
              </View>
            )
          })
        )}
      </View>

      {/* 发布浮钮 */}
      <Button className='mt-fab' onClick={handleCreate}><AppIcon name='plus' tone='white' size='sm' /><Text>发起约球</Text></Button>

      {/* 发布弹窗 */}
      {showCreate && (
        <View className='mt-modal' onClick={() => setShowCreate(false)}>
          <View className='mt-modal__panel' onClick={e => e.stopPropagation()}>
            <ScrollView scrollY className='mt-modal__scroll'>
              <Text className='mt-modal__title'>发布约球</Text>
              <Text className='biz-note'>城市：{city} · 本机演示</Text>
              <Text className='biz-label'>运动项目</Text><Picker mode='selector' range={filters.slice(1)} onChange={e => setForm({ ...form, sport: filters.slice(1)[Number(e.detail.value)] })}><View className='biz-input'>{form.sport}</View></Picker>
              <Text className='biz-label'>球场名称</Text><Input className='biz-input' placeholder='填写球场名称' maxlength={60} value={form.court} onInput={e => setForm({ ...form, court: e.detail.value })} />
              <Text className='biz-label'>日期</Text><Picker mode='date' start={localDate()} value={form.date} onChange={e => setForm({ ...form, date: e.detail.value })}><View className='biz-input'>{form.date}</View></Picker>
              <View className='biz-row'><Picker mode='time' value={form.startTime} onChange={e => setForm({ ...form, startTime: e.detail.value })}><View className='biz-button biz-button--secondary'>开始 {form.startTime}</View></Picker><Picker mode='time' value={form.endTime} onChange={e => setForm({ ...form, endTime: e.detail.value })}><View className='biz-button biz-button--secondary'>结束 {form.endTime}</View></Picker></View>
              <Text className='biz-label'>约球类型</Text>
              <View className='mt-modal__seg'>
                {['单打', '双打', '训练'].map(item => (
                  <View key={item} className={`mt-modal__seg-item ${form.type === item ? 'is-on' : ''}`} onClick={() => setForm({ ...form, type: item })}>{item}</View>
                ))}
              </View>
              <Text className='biz-label'>水平要求 / 总人数（含本人，2～100人）</Text>
              <View className='mt-modal__row'>
                <Input className='mt-modal__input mt-modal__input--half' placeholder='水平' maxlength={12} value={form.level} onInput={e => setForm({ ...form, level: e.detail.value })} />
                <Input className='mt-modal__input mt-modal__input--half' placeholder='名额' type='number' value={form.slots} onInput={e => setForm({ ...form, slots: e.detail.value })} />
              </View>
              <Text className='biz-label'>费用说明</Text><Input className='biz-input' maxlength={60} value={form.fee} onInput={e => setForm({ ...form, fee: e.detail.value })} />
              <Text className='biz-label'>备注</Text><Input className='biz-input' maxlength={200} value={form.desc} onInput={e => setForm({ ...form, desc: e.detail.value })} />
              {error && <Text className='biz-error'>{error}</Text>}
            </ScrollView>
            <View className='mt-modal__acts'>
              <View className='mt-modal__btn mt-modal__btn--no' onClick={() => setShowCreate(false)}>取消</View>
              <View className='mt-modal__btn mt-modal__btn--ok' onClick={submitCreate}>发布</View>
            </View>
          </View>
        </View>
      )}

      {selected && <View className='biz-sheet'><View className='biz-sheet__panel'>
        <Text className='biz-title'>{selected.type} · {selected.court}</Text><Text className='biz-note'>{selected.time} · 已确认 {selected.signed}/{selected.slots} 人（含发起人）</Text>
        <Text className='biz-note'>{selected.desc || '暂无补充说明'}</Text>
        {selected.mine && <>
          <Text className='biz-title'>报名申请</Text>
          {!selected.members?.length && <Text className='biz-note'>暂无报名申请</Text>}
          {selected.members?.map(member => <View key={member.userId} className='biz-section'>
            <Text>{member.nickname} · {{ pending: '待确认', confirmed: '已确认', rejected: '已拒绝', withdrawn: '已撤回' }[member.status]}</Text>
            {member.status === 'pending' && selected.status !== 'cancelled' && (selected.startsAt || 0) > Date.now() && <View className='biz-row'>
              <Button className='biz-button' disabled={selected.signed >= selected.slots} onClick={() => act(() => reviewMeetupApplication(selected.id, member.userId, true))}>确认参加</Button>
              <Button className='biz-button biz-button--secondary' onClick={() => act(() => reviewMeetupApplication(selected.id, member.userId, false))}>拒绝</Button>
            </View>}
          </View>)}
          <Button className='biz-button biz-button--danger' disabled={selected.status === 'cancelled'} onClick={async () => { const result = await Taro.showModal({ title: '取消约球', content: '整场约球将取消，所有报名者的状态与记录保留。' }); if (result.confirm) act(() => cancelMeetup(selected.id)) }}>取消整场约球</Button>
        </>}
        {selected.joined ? <>
          <Text className='biz-label'>约球留言（本机演示）</Text><Text className='biz-note'>留言仅在此设备可见，不是在线群聊。</Text>
          {selected.messages?.map(m => <View key={m.id} className='mt-message'><Text className='biz-meta'>{m.author} · {new Date(m.time).toLocaleTimeString()}</Text><Text className='biz-note'>{m.content}</Text></View>)}
          <Input className='biz-input' placeholder='约定到场时间或集合位置' value={message} maxlength={500} onInput={e => setMessage(e.detail.value)} />
          <Button className='biz-button' disabled={!message.trim() || selected.status === 'cancelled'} onClick={() => act(() => { sendMeetupMessage(selected.id, message); setMessage('') })}>发送留言</Button>
        </> : <Text className='biz-note'>发起人确认报名后，才可以进入约球留言区。</Text>}
        {error && <Text className='biz-error'>{error}</Text>}
        <Button className='biz-button biz-button--secondary' onClick={() => setSelectedId('')}>关闭详情</Button>
      </View></View>}
      <TabBar current='meetup' />
    </View>
  )
}