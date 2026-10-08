import { useState } from 'react'
import Taro from '@tarojs/taro'
import {
  Button,
  Image,
  Input,
  Picker,
  Radio,
  RadioGroup,
  Text,
  Video,
  View
} from '@tarojs/components'

import {
  getRatingApplication,
  MatchRecord,
  RatingVideoKey,
  submitRatingApplication
} from '../../../services/rating'
import { ensureLogin } from '../../../utils/auth'
import { isProfileComplete } from '../../../utils/profile'
import { getProfile } from '../../../utils/storage'
import './index.scss'
import NavBar from '../../../components/NavBar'

/** 三段必传动作视频的说明（需求文档 2.1.2 申请材料） */
const VIDEO_ITEMS: { key: RatingVideoKey; title: string; desc: string }[] = [
  { key: 'forehand', title: '正手击球视频', desc: '10~30 秒，侧面或后方拍摄，连续击球 5 拍以上' },
  { key: 'backhand', title: '反手击球视频', desc: '10~30 秒，侧面或后方拍摄，连续击球 5 拍以上' },
  { key: 'serve', title: '发球视频', desc: '10~30 秒，包含 3 次以上完整发球动作' }
]

const RESULT_OPTIONS: MatchRecord['result'][] = ['胜', '负']

const TODAY = new Date().toISOString().slice(0, 10)

let matchSeq = 0

const emptyMatch = (): MatchRecord => ({
  id: `m_${Date.now()}_${matchSeq++}`,
  name: '',
  date: '',
  opponent: '',
  score: '',
  result: ''
})

export default function RatingApply() {
  const [application] = useState(() => getRatingApplication())
  const [videos, setVideos] = useState<Record<RatingVideoKey, string>>(
    () => application?.videos || { forehand: '', backhand: '', serve: '' }
  )
  const [matches, setMatches] = useState<MatchRecord[]>(() => application?.matches || [])
  const [proofs, setProofs] = useState<string[]>(() => application?.proofs || [])
  const [submitting, setSubmitting] = useState(false)

  const chooseVideo = async (key: RatingVideoKey) => {
    try {
      const res = await Taro.chooseVideo({ sourceType: ['album', 'camera'] })
      // 时长校验（部分端拿不到 duration 时跳过，仅软提示不阻断）
      if (res.duration && (res.duration < 10 || res.duration > 30)) {
        Taro.showToast({ title: '建议时长 10~30 秒，过长会影响审核', icon: 'none' })
      }
      setVideos(prev => ({ ...prev, [key]: res.tempFilePath }))
    } catch {
      /* 用户取消选择 */
    }
  }

  const addMatch = () => setMatches(prev => [...prev, emptyMatch()])

  const removeMatch = (id: string) =>
    setMatches(prev => prev.filter(item => item.id !== id))

  const updateMatch = (id: string, patch: Partial<MatchRecord>) =>
    setMatches(prev => prev.map(item => (item.id === id ? { ...item, ...patch } : item)))

  const chooseProofs = async () => {
    try {
      const res = await Taro.chooseImage({ count: 6 - proofs.length })
      setProofs(prev => [...prev, ...res.tempFilePaths].slice(0, 6))
    } catch {
      /* 用户取消选择 */
    }
  }

  const removeProof = (index: number) =>
    setProofs(prev => prev.filter((_, i) => i !== index))

  const handleSubmit = async () => {
    if (!ensureLogin('登录后可申请评分')) return
    // 评审需要基础资料（昵称/水平/持拍手等）作为参考
    if (!isProfileComplete(getProfile())) {
      Taro.showModal({
        title: '请先完善资料',
        content: '提交评分申请前需补全昵称、球龄、持拍手等基础资料，供评审参考。',
        confirmText: '去完善',
        success: res => {
          if (res.confirm) {
            Taro.navigateTo({ url: '/pages/profile/edit/index' })
          }
        }
      })
      return
    }
    const missing = VIDEO_ITEMS.find(item => !videos[item.key])
    if (missing) {
      Taro.showToast({ title: `请上传${missing.title}`, icon: 'none' })
      return
    }
    // 已填写的比赛记录需要基础字段完整
    const invalidMatch = matches.find(m => !m.name || !m.date || !m.result)
    if (invalidMatch) {
      Taro.showToast({ title: '比赛记录需填写名称、日期和胜负', icon: 'none' })
      return
    }
    setSubmitting(true)
    try {
      await submitRatingApplication({ videos, matches, proofs })
      Taro.showModal({
        title: '提交成功',
        content: '申请已进入审核队列，评审完成后将通过消息通知你（当前为原型演示，未真实上传）',
        showCancel: false,
        success: () => Taro.navigateBack()
      })
    } catch (err) {
      console.error('[rating] submit failed', err)
      Taro.showToast({ title: '提交失败，请重试', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <NavBar title='评分申请' />
    <View className='rating'>
      {/* 已有申请的状态提示 */}
      {application && (
        <View className='rating__status'>
          <Text className='rating__status-badge'>{application.status}</Text>
          <Text className='rating__status-text'>
            上次提交：{application.submittedAt}，重新提交将覆盖原申请
          </Text>
        </View>
      )}

      {/* 动作视频上传 */}
      <View className='rating__section-title'>动作视频（必传）</View>
      {VIDEO_ITEMS.map(item => (
        <View key={item.key} className='rating__card'>
          <View className='rating__card-head'>
            <Text className='rating__card-title'>
              {item.title}<Text className='required'>*</Text>
            </Text>
            {videos[item.key] && (
              <Text className='rating__rechoose' onClick={() => chooseVideo(item.key)}>
                重新选择
              </Text>
            )}
          </View>
          <View className='rating__card-desc'>{item.desc}</View>
          {videos[item.key] ? (
            <Video className='rating__video' src={videos[item.key]} controls />
          ) : (
            <View className='rating__uploader' onClick={() => chooseVideo(item.key)}>
              <Text className='rating__uploader-icon'>＋</Text>
              <Text className='rating__uploader-text'>点击上传视频</Text>
            </View>
          )}
        </View>
      ))}

      {/* 比赛记录 */}
      <View className='rating__section-title'>
        比赛记录（可选加分项）
        <Text className='rating__section-action' onClick={addMatch}>＋ 添加</Text>
      </View>
      {matches.length === 0 && (
        <View className='rating__empty'>提供近期比赛记录有助于更准确的评级</View>
      )}
      {matches.map((match, index) => (
        <View key={match.id} className='rating__card'>
          <View className='rating__card-head'>
            <Text className='rating__card-title'>比赛 {index + 1}</Text>
            <Text className='rating__remove' onClick={() => removeMatch(match.id)}>删除</Text>
          </View>
          <View className='match-row'>
            <Text className='match-row__label'>名称</Text>
            <Input
              className='match-row__input'
              placeholder='如 市业余联赛 / 俱乐部内战'
              value={match.name}
              onInput={e => updateMatch(match.id, { name: e.detail.value })}
            />
          </View>
          <Picker
            mode='date'
            value={match.date || TODAY}
            end={TODAY}
            onChange={e => updateMatch(match.id, { date: e.detail.value })}
          >
            <View className='match-row'>
              <Text className='match-row__label'>日期</Text>
              <Text className={`match-row__value ${match.date ? '' : 'placeholder'}`}>
                {match.date || '请选择'}
              </Text>
            </View>
          </Picker>
          <View className='match-row'>
            <Text className='match-row__label'>对手</Text>
            <Input
              className='match-row__input'
              placeholder='昵称，可附评分如 张三（NTRP 3.5）'
              value={match.opponent}
              onInput={e => updateMatch(match.id, { opponent: e.detail.value })}
            />
          </View>
          <View className='match-row'>
            <Text className='match-row__label'>比分</Text>
            <Input
              className='match-row__input'
              placeholder='如 6-4 3-6 7-5'
              value={match.score}
              onInput={e => updateMatch(match.id, { score: e.detail.value })}
            />
          </View>
          <View className='match-row'>
            <Text className='match-row__label'>胜负</Text>
            <RadioGroup
              className='match-row__radios'
              name={`match-result-${match.id}`}
              onChange={e => updateMatch(match.id, { result: e.detail.value as MatchRecord['result'] })}
            >
              {RESULT_OPTIONS.map(option => (
                <Radio
                  key={option}
                  value={option}
                  checked={match.result === option}
                  color='#2E7D32'
                  className='match-row__radio'
                >
                  {option}
                </Radio>
              ))}
            </RadioGroup>
          </View>
        </View>
      ))}

      {/* 比赛凭证 */}
      <View className='rating__section-title'>比赛凭证（可选，最多 6 张）</View>
      <View className='rating__card'>
        <View className='rating__proofs'>
          {proofs.map((proof, index) => (
            <View key={proof} className='rating__proof'>
              <Image className='rating__proof-img' src={proof} mode='aspectFill' />
              <View className='rating__proof-remove' onClick={() => removeProof(index)}>×</View>
            </View>
          ))}
          {proofs.length < 6 && (
            <View className='rating__proof rating__proof--add' onClick={chooseProofs}>＋</View>
          )}
        </View>
        <View className='rating__card-desc'>比赛照片 / 成绩截图 / 视频截图均可</View>
      </View>

      {/* 提交 */}
      <View className='rating__footer'>
        <Button className='btn-primary' loading={submitting} onClick={handleSubmit}>
          提交评分申请
        </Button>
        <View className='rating__footer-tip'>
          评审流程：AI 辅助分析 → 认证教练人工评审 → 出具 NTRP 评分（约 3 个工作日）
        </View>
      </View>
    </View>
  </>
  )
}