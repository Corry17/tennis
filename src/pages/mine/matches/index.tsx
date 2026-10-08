import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Input, Picker, Text, Textarea, View } from '@tarojs/components'
import NavBar from '../../../components/NavBar'
import { deleteMatchRecord, getMatchRecords, matchSummary, PersonalMatch, PersonalMatchInput, saveMatchRecord } from '../../../services/matchRecords'
import { localDate } from '../../../services/reminders'
import { ensureLogin } from '../../../utils/auth'
import { isLoggedIn } from '../../../utils/storage'
import './index.scss'

const results = { win: '胜', loss: '负', unfinished: '未完成' }
const newForm = (): PersonalMatchInput => ({ opponent: '', partner: '', court: '', date: localDate(), format: 'singles', score: '', result: 'win', note: '' })
export default function MatchRecords() {
  const [records, setRecords] = useState<PersonalMatch[]>([])
  const [filter, setFilter] = useState('all')
  const [keyword, setKeyword] = useState('')
  const [form, setForm] = useState<PersonalMatchInput | null>(null)
  const [editingId, setEditingId] = useState<string>()
  const [error, setError] = useState('')
  const refresh = () => setRecords(isLoggedIn() ? getMatchRecords() : [])
  useDidShow(refresh)
  const list = records.filter(r => (filter === 'all' || r.format === filter) && `${r.opponent} ${r.partner} ${r.court} ${r.note}`.includes(keyword.trim()))
  const stats = matchSummary(list)
  const open = (record?: PersonalMatch) => {
    if (!ensureLogin('登录后管理比赛记录')) return
    setError(''); setEditingId(record?.id); setForm(record || newForm())
  }
  const save = () => {
    if (!form || !ensureLogin()) return
    try { saveMatchRecord(form, editingId); setForm(null); refresh() } catch (err) { setError(err instanceof Error ? err.message : '保存失败') }
  }
  return <View className='personal-matches'>
    <NavBar title='我的比赛记录' />
    <View className='biz-body'>
      <Text className='biz-title'>把每一场的收获记下来</Text>
      <Text className='biz-note'>个人手动记录保存在本机，不会自动计入小队战绩或官方评级。</Text>
      <Button className='biz-button' onClick={() => open()}>录入比赛</Button>
      <View className='biz-row'>{[['all', '全部'], ['singles', '单打'], ['doubles', '双打']].map(([key, label]) => <Button key={key} className={`biz-chip ${filter === key ? 'is-selected' : ''}`} onClick={() => setFilter(key)}>{label}</Button>)}</View>
      <Input className='biz-input' placeholder='搜索对手、球场或复盘笔记' value={keyword} onInput={e => setKeyword(e.detail.value)} />
      <Text className='biz-note'>当前筛选：{stats.wins} 胜 · {stats.losses} 负 · {stats.unfinished} 未完成 · 胜率 {stats.winRate === null ? '—' : `${stats.winRate}%`}</Text>
      {error && !form && <Text className='biz-error'>{error}</Text>}
      {!list.length && <View className='biz-empty'>暂无匹配的比赛记录，录入一场开始复盘。</View>}
      {list.map(r => <View key={r.id} className='biz-section'>
        <Text className='biz-title'>{results[r.result]} · 对阵 {r.opponent}</Text>
        <Text className='biz-note'>{r.date} · {r.format === 'singles' ? '单打' : `双打 / 搭档 ${r.partner}`} · {r.court || '场地未记录'}</Text>
        <Text className='personal-score'>{r.score || '未完成'}</Text>
        {r.note && <Text className='biz-note'>{r.note}</Text>}
        <View className='biz-row'><Button className='biz-button biz-button--secondary' onClick={() => open(r)}>编辑</Button><Button className='biz-button biz-button--danger' onClick={async () => {
          if (!ensureLogin()) return
          const response = await Taro.showModal({ title: '删除比赛记录', content: '删除后无法恢复，确认删除这场比赛吗？' })
          if (response.confirm) { try { deleteMatchRecord(r.id); refresh() } catch (err) { setError(err instanceof Error ? err.message : '删除失败') } }
        }}>删除</Button></View>
      </View>)}
    </View>
    {form && <View className='biz-sheet'><View className='biz-sheet__panel'>
      <Text className='biz-title'>{editingId ? '编辑比赛' : '录入比赛'}</Text>
      <Text className='biz-label'>比赛日期</Text><Picker mode='date' value={form.date} end={localDate()} onChange={e => setForm({ ...form, date: e.detail.value })}><View className='biz-input'>{form.date}</View></Picker>
      <View className='biz-row'>{(['singles', 'doubles'] as const).map(key => <Button key={key} className={`biz-chip ${form.format === key ? 'is-selected' : ''}`} onClick={() => setForm({ ...form, format: key })}>{key === 'singles' ? '单打' : '双打'}</Button>)}</View>
      <Text className='biz-label'>对手</Text><Input className='biz-input' maxlength={40} value={form.opponent} onInput={e => setForm({ ...form, opponent: e.detail.value })} />
      {form.format === 'doubles' && <><Text className='biz-label'>我的搭档</Text><Input className='biz-input' maxlength={40} value={form.partner} onInput={e => setForm({ ...form, partner: e.detail.value })} /></>}
      <Text className='biz-label'>球场（选填）</Text><Input className='biz-input' maxlength={60} value={form.court} onInput={e => setForm({ ...form, court: e.detail.value })} />
      <Text className='biz-label'>我的比赛结果</Text><View className='biz-row'>{(Object.keys(results) as PersonalMatchInput['result'][]).map(key => <Button key={key} className={`biz-chip ${form.result === key ? 'is-selected' : ''}`} onClick={() => setForm({ ...form, result: key })}>{results[key]}</Button>)}</View>
      <Text className='biz-label'>比分（例如 6-4 6-3，按我的视角填写）</Text><Input className='biz-input' maxlength={40} value={form.score} onInput={e => setForm({ ...form, score: e.detail.value })} />
      <Text className='biz-label'>复盘笔记（选填）</Text><Textarea className='biz-input biz-textarea' maxlength={1000} value={form.note} onInput={e => setForm({ ...form, note: e.detail.value })} />
      {error && <Text className='biz-error'>{error}</Text>}
      <View className='biz-row'><Button className='biz-button biz-button--secondary' onClick={() => setForm(null)}>取消</Button><Button className='biz-button' onClick={save}>保存比赛</Button></View>
    </View></View>}
  </View>
}
