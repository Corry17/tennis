import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Input, Text, View } from '@tarojs/components'

import { SPORTS } from '../../../../constants/plaza'
import {
  addMatchRecord,
  addSquadChallenge,
  addSquadMeetup,
  addSquadRollCall,
  applySquad,
  checkInChallenge,
  getChallengeProgress,
  getSquadById,
  joinSquadChallenge,
  removeMatchRecord,
  toggleActivityJoin,
  toggleMeetupJoin,
  voteRollCall
} from '../../../../services/plazaFeed'
import type { SquadActivity } from '../../../../services/plazaFeed'
import { getCity, getSportKey, isLoggedIn } from '../../../../utils/storage'
import { ensureLogin } from '../../../../utils/auth'
import { squadUrl } from '../../../../utils/plazaNavigation'
import NavBar from '../../../../components/NavBar'
import './index.scss'

const CREST_GRADIENTS = [
  'linear-gradient(135deg, #14532d 0%, #15803d 100%)',
  'linear-gradient(135deg, #1e3a5f 0%, #2563a8 100%)',
  'linear-gradient(135deg, #7c2d12 0%, #c2410c 100%)',
  'linear-gradient(135deg, #4c1d95 0%, #7c3aed 100%)',
  'linear-gradient(135deg, #155e75 0%, #0e7490 100%)',
  'linear-gradient(135deg, #831843 0%, #be123c 100%)'
]

const MEMBER_COLORS = ['#14532d', '#b45309', '#1d4ed8', '#7c3aed', '#0e7490', '#be123c']

const MEMBER_NAMES = [
  '我', '林小球', 'Ace 王', '球拍收藏家', '跑动永动机', '新手小王',
  '热心老张', '理疗师李姐', '慢镜爱好者', '羽球阿哲', '底线钉子户', '发球机器'
]

const FEED_POSTS = [
  { author: '队长老陈', time: '30 分钟前', content: '本周训练改到周四晚上，场地已订好，大家准时到！' },
  { author: 'Ace 王', time: '2 小时前', content: '昨天对拉的视频我剪辑好了，发在群里大家看看自己的动作' },
  { author: '新手小王', time: '5 小时前', content: '谢谢大家今天的指点，正手感觉顺多了！' }
]

const CONTENT_TABS = [
  { key: '动态', icon: '💬' },
  { key: '活动', icon: '📅' },
  { key: '挑战', icon: '🎯' },
  { key: '约球', icon: '🤝' },
  { key: '战绩', icon: '📊' }
]

function crestGradient(id: string): string {
  return CREST_GRADIENTS[id.charCodeAt(1) % CREST_GRADIENTS.length]
}

export default function SquadHome() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const [squad, setSquad] = useState(() =>
    getSquadById(sport.key, sport.name, getCity(), id)
  )
  const [tab, setTab] = useState('动态')
  const [liked, setLiked] = useState<Record<number, boolean>>({})

  const [challengeVisible, setChallengeVisible] = useState(false)
  const [newChallenge, setNewChallenge] = useState({ title: '', target: '', unit: '个' })
  const [matchVisible, setMatchVisible] = useState(false)
  const [newMatch, setNewMatch] = useState({ opponent: '', score: '', result: 'win' as 'win' | 'loss' | 'draw' })
  const [meetupVisible, setMeetupVisible] = useState(false)
  const [newMeetup, setNewMeetup] = useState({ title: '', venue: '', time: '', slots: '4' })
  const [rollCallVisible, setRollCallVisible] = useState(false)
  const [newRollCall, setNewRollCall] = useState({ title: '', options: '' })

  const refresh = () => {
    const updated = getSquadById(sport.key, sport.name, getCity(), id)
    if (updated) setSquad(updated)
  }

  useDidShow(() => {
    if (!ensureLogin('入队并登录后可进入队内主页')) return
    const current = getSquadById(sport.key, sport.name, getCity(), id)
    setSquad(current)
    if (current && !current.member && !current.mine && !current.managed) {
      Taro.redirectTo({ url: squadUrl(current) })
    }
  })

  if (!squad) {
    return (
      <View className='detail-missing'>
        <Text>小队不存在</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }

  if (!isLoggedIn() || (!squad.member && !squad.mine && !squad.managed)) {
    return <View className='sh-page'><NavBar title='小队' /><View className='sh-null'>入队后才能查看队内内容</View></View>
  }

  const handleToggleActivity = (activity: SquadActivity) => {
    toggleActivityJoin(squad.id, activity.id)
    const updated = getSquadById(sport.key, sport.name, getCity(), id)
    if (updated) setSquad(updated)
  }

  const submitChallenge = () => {
    if (!newChallenge.title.trim()) { Taro.showToast({ title: '请输入挑战名称', icon: 'none' }); return }
    const ok = addSquadChallenge(squad.id, { title: newChallenge.title.trim(), target: Number(newChallenge.target) || 100, unit: newChallenge.unit, deadline: '本周日' })
    if (!ok) { Taro.showToast({ title: '只有队长可以发布挑战', icon: 'none' }); return }
    setChallengeVisible(false); setNewChallenge({ title: '', target: '', unit: '个' }); refresh()
    Taro.showToast({ title: '挑战已发布', icon: 'success' })
  }

  const handleChallengeCheckIn = (challengeId: string) => {
    checkInChallenge(squad.id, challengeId); refresh()
    Taro.showToast({ title: '打卡成功，已同步成长记录', icon: 'success' })
  }

  const handleJoinChallenge = (challengeId: string) => {
    joinSquadChallenge(squad.id, challengeId); refresh()
    Taro.showToast({ title: '已加入挑战，开始打卡吧', icon: 'success' })
  }

  const submitMatch = () => {
    if (!newMatch.opponent.trim()) { Taro.showToast({ title: '请输入对手', icon: 'none' }); return }
    const ok = addMatchRecord(squad.id, { opponent: newMatch.opponent.trim(), score: newMatch.score.trim() || '—', result: newMatch.result, date: '今天' })
    if (!ok) { Taro.showToast({ title: '只有队长可以录入比赛', icon: 'none' }); return }
    setMatchVisible(false); setNewMatch({ opponent: '', score: '', result: 'win' }); refresh()
    Taro.showToast({ title: '比赛已记录', icon: 'success' })
  }

  const submitMeetup = () => {
    if (!newMeetup.title.trim()) { Taro.showToast({ title: '请输入约球标题', icon: 'none' }); return }
    const ok = addSquadMeetup(squad.id, { title: newMeetup.title.trim(), venue: newMeetup.venue.trim() || '场地待定', time: newMeetup.time.trim() || '时间待定', slots: Number(newMeetup.slots) || 4 })
    if (!ok) { Taro.showToast({ title: '只有队长可以发起约球', icon: 'none' }); return }
    setMeetupVisible(false); setNewMeetup({ title: '', venue: '', time: '', slots: '4' }); refresh()
    Taro.showToast({ title: '约球已发布到队内', icon: 'success' })
  }

  const handleMeetupJoin = (meetupId: string) => { toggleMeetupJoin(squad.id, meetupId); refresh() }

  const submitRollCall = () => {
    if (!newRollCall.title.trim()) { Taro.showToast({ title: '请输入接龙标题', icon: 'none' }); return }
    const options = newRollCall.options.split(/[,，]/).map(item => item.trim()).filter(Boolean)
    if (options.length < 2) { Taro.showToast({ title: '请至少填写 2 个选项（逗号分隔）', icon: 'none' }); return }
    const ok = addSquadRollCall(squad.id, { title: newRollCall.title.trim(), options })
    if (!ok) { Taro.showToast({ title: '只有队长可以发起接龙', icon: 'none' }); return }
    setRollCallVisible(false); setNewRollCall({ title: '', options: '' }); refresh()
    Taro.showToast({ title: '接龙已发布', icon: 'success' })
  }

  const matches = squad.matches || []
  const wins = matches.filter(m => m.result === 'win').length
  const losses = matches.filter(m => m.result === 'loss').length
  const draws = matches.filter(m => m.result === 'draw').length
  const winRate = matches.length ? Math.round((wins / matches.length) * 100) : 0

  const handleExit = () => {
    Taro.showModal({
      title: '退出小队',
      content: `退出后不再接收「${squad.name}」的活动通知，确定退出吗？`,
      success: res => {
        if (!res.confirm) return
        applySquad(squad.id, squad.name, squad.code)
        Taro.showToast({ title: '已退出小队', icon: 'success' })
        setTimeout(() => Taro.navigateBack(), 600)
      }
    })
  }

  return (
    <View className='sh-page'>
      <NavBar title={squad.name} />
      {(squad.mine || squad.managed) && <View className='sh-pad'><View className='sh-card__add' onClick={() => Taro.navigateTo({ url: `/pages/plaza/squad/index?id=${encodeURIComponent(id)}` })}>管理小队 ›</View></View>}

      {/* ── 紧凑队徽头卡 ── */}
      <View className='sh-hero' style={{ background: crestGradient(id) }}>
        <View className='sh-hero__row'>
          <View className='sh-hero__badge'><Text className='sh-hero__emoji'>{squad.emoji}</Text></View>
          <View className='sh-hero__info'>
            <Text className='sh-hero__name'>{squad.name}</Text>
            <View className='sh-hero__meta'>
              <Text className='sh-hero__code'>{squad.code}</Text>
              {squad.recruiting && <Text className='sh-hero__recruit'>招募中</Text>}
            </View>
          </View>
        </View>
        <View className='sh-hero__stats'>
          <View className='sh-hero__stat'><Text className='sh-hero__num'>{squad.members}</Text><Text className='sh-hero__label'>队员</Text></View>
          <View className='sh-hero__divider' />
          <View className='sh-hero__stat'><Text className='sh-hero__num'>{squad.activities.length}</Text><Text className='sh-hero__label'>活动</Text></View>
          <View className='sh-hero__divider' />
          <View className='sh-hero__stat'><Text className='sh-hero__num'>{wins}<Text className='sh-hero__sub'>胜 {losses}负</Text></Text><Text className='sh-hero__label'>战绩</Text></View>
          <View className='sh-hero__divider' />
          <View className='sh-hero__stat'><Text className='sh-hero__num'>{winRate}%</Text><Text className='sh-hero__label'>胜率</Text></View>
        </View>
      </View>

      {/* ── 快速操作行 ── */}
      <View className='sh-actions'>
        {[
          { icon: '🎯', label: '打卡', key: 'checkin' },
          { icon: '🤝', label: '约球', key: 'meetup' },
          { icon: '📊', label: '战绩', key: 'match' },
          { icon: '📌', label: '接龙', key: 'rollcall' }
        ].map(item => (
          <View key={item.key} className='sh-action' onClick={() => {
            if (item.key === 'checkin') {
              const joinedChallenge = squad.challenges.find(c => c.joined)
              if (joinedChallenge) handleChallengeCheckIn(joinedChallenge.id)
              else Taro.showToast({ title: '先加入挑战再打卡', icon: 'none' })
              return
            }
            if (item.key === 'meetup') { setMeetupVisible(true); return }
            if (item.key === 'match') { setMatchVisible(true); return }
            if (item.key === 'rollcall') { squad.mine ? setRollCallVisible(true) : Taro.showToast({ title: '只有队长可以发起接龙', icon: 'none' }) }
          }}>
            <View className='sh-action__icon'><Text>{item.icon}</Text></View>
            <Text className='sh-action__label'>{item.label}</Text>
          </View>
        ))}
      </View>

      {/* ── 横向 pill tab ── */}
      <View className='sh-pills'>
        {CONTENT_TABS.map(item => (
          <View key={item.key} className={`sh-pill ${item.key === tab ? 'is-active' : ''}`} onClick={() => setTab(item.key)}>
            <Text>{item.icon} {item.key}</Text>
          </View>
        ))}
      </View>

      {/* ═══ 动态 tab ═══ */}
      {tab === '动态' && (
        <View className='sh-pad'>
          {FEED_POSTS.map((post, index) => (
            <View key={index} className='sh-card'>
              <View className='sh-card__head'>
                <View className='sh-card__avatar'>{post.author.slice(0, 1)}</View>
                <View><Text className='sh-card__author'>{post.author}</Text><Text className='sh-card__time'>{post.time}</Text></View>
              </View>
              <Text className='sh-card__body'>{post.content}</Text>
              <View className='sh-card__bar'>
                <Text className={`sh-card__like ${liked[index] ? 'is-on' : ''}`} onClick={() => setLiked(prev => ({ ...prev, [index]: !prev[index] }))}>
                  {liked[index] ? '❤️' : '🤍'} {liked[index] ? 1 : 0}
                </Text>
                <Text className='sh-card__reply'>💬 回复</Text>
              </View>
            </View>
          ))}
        </View>
      )}

      {/* ═══ 活动 tab ═══ */}
      {tab === '活动' && (
        <View className='sh-pad'>
          {squad.activities.length === 0
            ? <View className='sh-null'><Text>还没有活动，等队长发布吧</Text></View>
            : squad.activities.map(activity => (
                <View key={activity.id} className='sh-card sh-card--row'>
                  <View className='sh-card__icon'>{activity.joined ? '🎾' : '📅'}</View>
                  <View className='sh-card__mid'>
                    <Text className='sh-card__title'>{activity.title}</Text>
                    <Text className='sh-card__desc'>🕐 {activity.schedule}</Text>
                    {activity.desc && <Text className='sh-card__desc'>{activity.desc}</Text>}
                  </View>
                  <View className={`sh-card__btn ${activity.joined ? 'is-in' : ''}`} onClick={() => handleToggleActivity(activity)}>
                    {activity.joined ? '已报名' : '报名'}
                  </View>
                </View>
              ))}
        </View>
      )}

      {/* ═══ 挑战 tab（含接龙） ═══ */}
      {tab === '挑战' && (
        <View className='sh-pad'>
          <View className='sh-card__bar--edge'>
            <Text className='sh-card__label'>🎯 本周挑战</Text>
            {squad.mine && <Text className='sh-card__add' onClick={() => setChallengeVisible(true)}>＋ 发布</Text>}
          </View>
          {squad.challenges.length === 0
            ? <View className='sh-null'><Text>{squad.mine ? '发布第一条挑战' : '队长还没发布挑战'}</Text></View>
            : squad.challenges.map(challenge => {
                const progress = challenge.myProgress || getChallengeProgress(squad.id, challenge.id)
                const percent = Math.min(100, Math.round((progress / challenge.target) * 100))
                return (
                  <View key={challenge.id} className='sh-card'>
                    <View className='sh-card__mid'>
                      <Text className='sh-card__title'>{challenge.title}</Text>
                      <Text className='sh-card__desc'>{challenge.creator} 发起 · {challenge.deadline}</Text>
                    </View>
                    {challenge.joined ? (
                      <View className='sh-challenge__body'>
                        <View className='sh-bar'><View className='sh-bar__fill' style={{ width: `${percent}%` }} /></View>
                        <View className='sh-challenge__foot'>
                          <Text className='sh-challenge__num'>{progress}/{challenge.target}</Text>
                          <Text className='sh-challenge__btn' onClick={() => handleChallengeCheckIn(challenge.id)}>打卡 +1</Text>
                        </View>
                      </View>
                    ) : (
                      <Text className='sh-challenge__join' onClick={() => handleJoinChallenge(challenge.id)}>加入挑战</Text>
                    )}
                  </View>
                )
              })}
          {/* 接龙区块 */}
          {squad.rollCalls.length > 0 && (
            <>
              <Text className='sh-card__label' style={{ marginTop: 24 }}>📌 队内接龙</Text>
              {squad.rollCalls.map(rc => (
                <View key={rc.id} className='sh-card'>
                  <Text className='sh-card__title'>{rc.title}</Text>
                  <View style={{ display: 'flex', flexWrap: 'wrap', marginTop: 12, gap: 10 }}>
                    {rc.options.map(option => (
                      <View key={option} className='sh-rollcall__opt' style={{
                        padding: '10px 22px', borderRadius: 16, fontSize: 24,
                        background: rc.myChoice === option ? '#14532d' : '#f6f5f2',
                        color: rc.myChoice === option ? '#fff' : '#57534e',
                        fontWeight: rc.myChoice === option ? 600 : 400,
                        border: '1px solid rgba(28,25,23,0.06)'
                      }} onClick={() => { voteRollCall(squad.id, rc.id, option); refresh() }}>
                        {option} <Text style={{ marginLeft: 8, fontSize: 20, color: rc.myChoice === option ? 'rgba(255,255,255,0.7)' : '#a8a29e' }}>{rc.counts[option] || 0}人</Text>
                      </View>
                    ))}
                  </View>
                  {rc.myChoice && <Text style={{ marginTop: 10, fontSize: 21, color: '#14532d', fontWeight: 600 }}>我的选择：{rc.myChoice}</Text>}
                </View>
              ))}
            </>
          )}
        </View>
      )}

      {/* ═══ 约球 tab ═══ */}
      {tab === '约球' && (
        <View className='sh-pad'>
          <View className='sh-card__bar--edge'>
            <Text className='sh-card__label'>🤝 队内约球</Text>
            <Text className='sh-card__add' onClick={() => setMeetupVisible(true)}>＋ 发起</Text>
          </View>
          {squad.meetups.length === 0
            ? <View className='sh-null'><Text>还没有约球局</Text></View>
            : squad.meetups.slice(0, 5).map(meetup => (
                <View key={meetup.id} className='sh-card sh-card--row'>
                  <View className='sh-card__icon'>🎾</View>
                  <View className='sh-card__mid'>
                    <Text className='sh-card__title'>{meetup.title}</Text>
                    <Text className='sh-card__desc'>🕐 {meetup.time} · 📍 {meetup.venue} · 名额 {meetup.slots}人</Text>
                  </View>
                  <View className={`sh-card__btn ${meetup.joined ? 'is-in' : ''}`} onClick={() => handleMeetupJoin(meetup.id)}>
                    {meetup.joined ? '已报' : '报名'}
                  </View>
                </View>
              ))}
        </View>
      )}

      {/* ═══ 战绩 tab ═══ */}
      {tab === '战绩' && (
        <View className='sh-pad'>
          <View className='sh-card sh-card--compact'>
            <View className='sh-stat__row'>
              {[{ num: wins, label: '胜' }, { num: losses, label: '负' }, { num: draws, label: '平' }, { num: `${winRate}%`, label: '胜率' }].map(item => (
                <View key={item.label} className='sh-stat__cell'>
                  <Text className='sh-stat__num'>{item.num}</Text>
                  <Text className='sh-stat__label'>{item.label}</Text>
                </View>
              ))}
            </View>
          </View>
          <View className='sh-card__bar--edge'>
            <Text className='sh-card__label'>📋 比赛记录</Text>
            {squad.mine && <Text className='sh-card__add' onClick={() => setMatchVisible(true)}>＋ 录入</Text>}
          </View>
          {matches.length === 0
            ? <View className='sh-null'><Text>还没有比赛记录</Text></View>
            : matches.slice(0, 5).map(match => (
                <View key={match.id} className='sh-card sh-card--row'>
                  <View className={`sh-card__badge is-${match.result}`}>{match.result === 'win' ? '胜' : match.result === 'loss' ? '负' : '平'}</View>
                  <View className='sh-card__mid'>
                    <Text className='sh-card__title'>vs {match.opponent}</Text>
                    <Text className='sh-card__desc'>{match.score} · {match.date}</Text>
                  </View>
                  {squad.mine && <Text className='sh-card__del' onClick={() => { removeMatchRecord(squad.id, match.id); refresh() }}>删除</Text>}
                </View>
              ))}
        </View>
      )}

      {/* ── 队员 + 退出 ── */}
      <View className='sh-pad'>
        <Text className='sh-card__label'>👥 队员 ({MEMBER_NAMES.length} 人)</Text>
        <View className='sh-members'>
          {MEMBER_NAMES.map((name, idx) => (
            <View key={name} className='sh-member'>
              <View className='sh-member__av' style={{ background: MEMBER_COLORS[idx % MEMBER_COLORS.length] }}>
                <Text className='sh-member__letter'>{name.slice(0, 1)}</Text>
              </View>
              <Text className='sh-member__name'>{name}</Text>
              {name === '我' && <Text className='sh-member__tag'>我</Text>}
              {name === '队长老陈' && <Text className='sh-member__tag'>队长</Text>}
            </View>
          ))}
        </View>
      </View>

      {!squad.mine && <View className='sh-exit' onClick={handleExit}>退出小队</View>}

      {/* ═══ 弹窗 ═══ */}
      {challengeVisible && (
        <View className='sh-modal' onClick={() => setChallengeVisible(false)}>
          <View className='sh-modal__panel' onClick={e => e.stopPropagation()}>
            <Text className='sh-modal__title'>发布挑战</Text>
            <Input className='sh-modal__input' placeholder='挑战名称，如：本周发球 200 个' maxlength={20} value={newChallenge.title} onInput={e => setNewChallenge({ ...newChallenge, title: e.detail.value })} />
            <View className='sh-modal__row'>
              <Input className='sh-modal__input sh-modal__input--half' placeholder='目标次数' type='number' value={newChallenge.target} onInput={e => setNewChallenge({ ...newChallenge, target: e.detail.value })} />
              <Input className='sh-modal__input sh-modal__input--half' placeholder='单位（个/次/小时）' maxlength={4} value={newChallenge.unit} onInput={e => setNewChallenge({ ...newChallenge, unit: e.detail.value })} />
            </View>
            <View className='sh-modal__acts'>
              <View className='sh-modal__btn sh-modal__btn--no' onClick={() => setChallengeVisible(false)}>取消</View>
              <View className='sh-modal__btn sh-modal__btn--ok' onClick={submitChallenge}>发布</View>
            </View>
          </View>
        </View>
      )}

      {matchVisible && (
        <View className='sh-modal' onClick={() => setMatchVisible(false)}>
          <View className='sh-modal__panel' onClick={e => e.stopPropagation()}>
            <Text className='sh-modal__title'>录入比赛</Text>
            <Input className='sh-modal__input' placeholder='对手，如：福田拍友会' maxlength={16} value={newMatch.opponent} onInput={e => setNewMatch({ ...newMatch, opponent: e.detail.value })} />
            <Input className='sh-modal__input' placeholder='比分，如：6-4' maxlength={10} value={newMatch.score} onInput={e => setNewMatch({ ...newMatch, score: e.detail.value })} />
            <View className='sh-modal__seg'>
              {[{ key: 'win' as const, label: '胜' }, { key: 'loss' as const, label: '负' }, { key: 'draw' as const, label: '平' }].map(item => (
                <View key={item.key} className={`sh-modal__seg-item ${newMatch.result === item.key ? 'is-on' : ''}`} onClick={() => setNewMatch({ ...newMatch, result: item.key })}>{item.label}</View>
              ))}
            </View>
            <View className='sh-modal__acts'>
              <View className='sh-modal__btn sh-modal__btn--no' onClick={() => setMatchVisible(false)}>取消</View>
              <View className='sh-modal__btn sh-modal__btn--ok' onClick={submitMatch}>保存</View>
            </View>
          </View>
        </View>
      )}

      {meetupVisible && (
        <View className='sh-modal' onClick={() => setMeetupVisible(false)}>
          <View className='sh-modal__panel' onClick={e => e.stopPropagation()}>
            <Text className='sh-modal__title'>发起队内约球</Text>
            <Input className='sh-modal__input' placeholder='标题，如：周六下午练球局' maxlength={20} value={newMeetup.title} onInput={e => setNewMeetup({ ...newMeetup, title: e.detail.value })} />
            <Input className='sh-modal__input' placeholder='场地，如：南山区网球场 3 号场' maxlength={20} value={newMeetup.venue} onInput={e => setNewMeetup({ ...newMeetup, venue: e.detail.value })} />
            <View className='sh-modal__row'>
              <Input className='sh-modal__input sh-modal__input--half' placeholder='时间，如：周六 15:00' maxlength={12} value={newMeetup.time} onInput={e => setNewMeetup({ ...newMeetup, time: e.detail.value })} />
              <Input className='sh-modal__input sh-modal__input--half' placeholder='名额' type='number' maxlength={3} value={newMeetup.slots} onInput={e => setNewMeetup({ ...newMeetup, slots: e.detail.value })} />
            </View>
            <View className='sh-modal__acts'>
              <View className='sh-modal__btn sh-modal__btn--no' onClick={() => setMeetupVisible(false)}>取消</View>
              <View className='sh-modal__btn sh-modal__btn--ok' onClick={submitMeetup}>发布</View>
            </View>
          </View>
        </View>
      )}

      {rollCallVisible && (
        <View className='sh-modal' onClick={() => setRollCallVisible(false)}>
          <View className='sh-modal__panel' onClick={e => e.stopPropagation()}>
            <Text className='sh-modal__title'>发起队内接龙</Text>
            <Input className='sh-modal__input' placeholder='接龙问题，如：周六训练谁参加？' maxlength={24} value={newRollCall.title} onInput={e => setNewRollCall({ ...newRollCall, title: e.detail.value })} />
            <Input className='sh-modal__input' placeholder='选项，用逗号分隔，如：去,不去,晚点到' maxlength={30} value={newRollCall.options} onInput={e => setNewRollCall({ ...newRollCall, options: e.detail.value })} />
            <View className='sh-modal__acts'>
              <View className='sh-modal__btn sh-modal__btn--no' onClick={() => setRollCallVisible(false)}>取消</View>
              <View className='sh-modal__btn sh-modal__btn--ok' onClick={submitRollCall}>发布</View>
            </View>
          </View>
        </View>
      )}
    </View>
  )
}