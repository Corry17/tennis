import { useState } from 'react'
import Taro, { useDidShow, useRouter } from '@tarojs/taro'
import { Button, Image, Text, View } from '@tarojs/components'

import {
  createActionAnalysis,
  createMatchAnalysis,
  fetchAnalysisTasks
} from '../../services/analysis'
import { fetchMedia } from '../../services/media'
import { SHOT_TYPES, STATUS_TEXT } from '../../types/media'
import type { AnalysisTask } from '../../types/media'
import {
  AnalysisDraft,
  clearDraft,
  getDraft,
  setDraft
} from '../../utils/analysisDraft'
import { ensureLogin } from '../../utils/auth'
import './index.scss'
import NavBar from '../../components/NavBar'

/**
 * 球技分析：独立的分析入口。
 * 流程：选分析类型 → 从素材库选素材 →（视频动作分析时）选一帧 → 选动作类型 → 提交
 */
export default function Analysis() {
  const router = useRouter()
  const presetMediaId = router.params.mediaId || ''
  const presetKind = router.params.kind as 'action' | 'match' | undefined

  const [draft, setDraftState] = useState<AnalysisDraft>(() => getDraft())
  const [tasks, setTasks] = useState<AnalysisTask[]>([])
  const [submitting, setSubmitting] = useState(false)

  const update = (patch: Partial<AnalysisDraft>) => {
    setDraft(patch)
    setDraftState(getDraft())
  }

  useDidShow(async () => {
    if (!ensureLogin('登录后可使用球技分析')) return

    // 从素材详情页带 mediaId 进来时，预填素材（并按长按选的类型预选）
    if (presetMediaId) {
      const media = await fetchMedia(presetMediaId)
      if (media && media.id !== getDraft().media?.id) {
        update({
          media,
          frameTime: undefined,
          framePreview: undefined,
          ...(presetKind ? { kind: presetKind } : {})
        })
      } else if (presetKind && getDraft().kind !== presetKind) {
        update({ kind: presetKind })
      }
    }
    setDraftState(getDraft())
    setTasks(await fetchAnalysisTasks())
  })

  const media = draft.media
  const needFrame = draft.kind === 'action' && media?.type === 'video'

  const handleSubmit = async () => {
    if (!media) {
      Taro.showToast({ title: '请先选择素材', icon: 'none' })
      return
    }
    if (draft.kind === 'match' && media.type !== 'video') {
      Taro.showToast({ title: '比赛分析只支持视频', icon: 'none' })
      return
    }
    if (needFrame && draft.frameTime === undefined) {
      Taro.showToast({ title: '请先选择要分析的画面', icon: 'none' })
      return
    }

    setSubmitting(true)
    try {
      const taskId =
        draft.kind === 'match'
          ? await createMatchAnalysis(media.id)
          : await createActionAnalysis({
              mediaId: media.id,
              shotType: draft.shotType || SHOT_TYPES[0],
              frameTime: needFrame ? draft.frameTime : undefined
            })
      clearDraft()
      Taro.navigateTo({ url: `/pages/analysis/report/index?id=${taskId}` })
    } catch (err) {
      Taro.showToast({ title: (err as Error).message || '提交失败', icon: 'none' })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <>
      <NavBar title='球技分析' />
    <View className='analysis'>
      {/* 1. 分析类型 */}
      <View className='analysis__section'>1. 选择分析类型</View>
      <View className='kind-row'>
        <View
          className={`kind-card ${draft.kind === 'action' ? 'is-active' : ''}`}
          onClick={() => update({ kind: 'action' })}
        >
          <Text className='kind-card__icon'>🎯</Text>
          <Text className='kind-card__title'>动作分析</Text>
          <Text className='kind-card__desc'>照片或视频某一帧{'\n'}标注错误 + 三阶段点评</Text>
        </View>
        <View
          className={`kind-card ${draft.kind === 'match' ? 'is-active' : ''}`}
          onClick={() => update({ kind: 'match' })}
        >
          <Text className='kind-card__icon'>🏟️</Text>
          <Text className='kind-card__title'>比赛分析</Text>
          <Text className='kind-card__desc'>整段比赛视频{'\n'}轨迹 · 跑动 · 热力图</Text>
        </View>
      </View>

      {/* 2. 选素材 */}
      <View className='analysis__section'>2. 选择素材</View>
      <View
        className='picker-card'
        onClick={() =>
          Taro.navigateTo({
            url: `/pages/analysis/picker/index?type=${draft.kind === 'match' ? 'video' : ''}`
          })
        }
      >
        {media ? (
          <View className='picker-card__filled'>
            <View className='picker-card__thumb'>
              {media.type === 'image' || media.cover ? (
                <Image
                  className='picker-card__img'
                  src={media.cover || media.url}
                  mode='aspectFill'
                />
              ) : (
                <Text className='picker-card__icon'>🎬</Text>
              )}
            </View>
            <View className='picker-card__info'>
              <Text className='picker-card__name'>
                {media.type === 'video' ? '视频' : '照片'}
                {media.duration ? ` · ${media.duration}s` : ''}
              </Text>
              <Text className='picker-card__hint'>点击可更换素材</Text>
            </View>
            <Text className='picker-card__arrow'>›</Text>
          </View>
        ) : (
          <View className='picker-card__empty'>
            <Text className='picker-card__empty-icon'>📂</Text>
            <Text className='picker-card__empty-text'>从素材库选择</Text>
          </View>
        )}
      </View>

      {/* 3. 选帧（仅视频 + 动作分析） */}
      {needFrame && (
        <View>
          <View className='analysis__section'>3. 选择要分析的画面</View>
          <View
            className='picker-card'
            onClick={() =>
              Taro.navigateTo({
                url: `/pages/analysis/frames/index?mediaId=${media!.id}`
              })
            }
          >
            {draft.frameTime !== undefined ? (
              <View className='picker-card__filled'>
                <View className='picker-card__thumb'>
                  {draft.framePreview ? (
                    <Image
                      className='picker-card__img'
                      src={draft.framePreview}
                      mode='aspectFill'
                    />
                  ) : (
                    <Text className='picker-card__icon'>🖼️</Text>
                  )}
                </View>
                <View className='picker-card__info'>
                  <Text className='picker-card__name'>
                    第 {draft.frameTime.toFixed(1)} 秒
                  </Text>
                  <Text className='picker-card__hint'>点击可重新选帧</Text>
                </View>
                <Text className='picker-card__arrow'>›</Text>
              </View>
            ) : (
              <View className='picker-card__empty'>
                <Text className='picker-card__empty-icon'>🖼️</Text>
                <Text className='picker-card__empty-text'>挑选击球瞬间</Text>
              </View>
            )}
          </View>
        </View>
      )}

      {/* 4. 动作类型 */}
      {draft.kind === 'action' && (
        <View>
          <View className='analysis__section'>
            {needFrame ? '4' : '3'}. 选择动作类型
          </View>
          <View className='shot-row'>
            {SHOT_TYPES.map(item => (
              <View
                key={item}
                className={`shot-chip ${
                  (draft.shotType || SHOT_TYPES[0]) === item ? 'is-active' : ''
                }`}
                onClick={() => update({ shotType: item })}
              >
                {item}
              </View>
            ))}
          </View>
        </View>
      )}

      <View className='analysis__footer'>
        <Button className='btn-primary' loading={submitting} onClick={handleSubmit}>
          {draft.kind === 'match' ? '开始比赛分析' : '开始动作分析'}
        </Button>
        <Text className='analysis__tip'>
          {draft.kind === 'match'
            ? '要求固定机位、画面可见全场，耗时约数分钟'
            : 'AI 会在原图上标注问题并给出三阶段改进建议'}
        </Text>
      </View>

      {/* 历史记录 */}
      {tasks.length > 0 && (
        <View>
          <View className='analysis__section'>分析记录</View>
          {tasks.slice(0, 10).map(task => (
            <View
              key={task.id}
              className='record'
              onClick={() =>
                Taro.navigateTo({ url: `/pages/analysis/report/index?id=${task.id}` })
              }
            >
              <View className='record__head'>
                <Text className='record__kind'>
                  {task.kind === 'action' ? '🎯 动作分析' : '🏟️ 比赛分析'}
                </Text>
                <Text className={`record__status is-${task.status}`}>
                  {STATUS_TEXT[task.status]}
                </Text>
              </View>
              <Text className='record__desc'>
                {task.shotType || (task.kind === 'match' ? '整场比赛' : '击球动作')}
                {task.frameTime !== null ? ` · 第 ${task.frameTime.toFixed(1)} 秒` : ''}
              </Text>
              {task.report?.summary && (
                <Text className='record__summary'>{task.report.summary}</Text>
              )}
              <Text className='record__time'>
                {new Date(task.createdAt).toLocaleString()}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  </>
  )
}