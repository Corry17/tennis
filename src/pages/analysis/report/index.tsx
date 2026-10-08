import { useEffect, useRef, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Image, Text, Video, View } from '@tarojs/components'

import { fetchAnalysisTask } from '../../../services/analysis'
import { STATUS_TEXT } from '../../../types/media'
import type { AnalysisTask } from '../../../types/media'
import './index.scss'
import NavBar from '../../../components/NavBar'

/** 轮询间隔：分析耗时通常 10~60 秒，3 秒一次足够且不浪费请求 */
const POLL_INTERVAL = 3000

export default function AnalysisReport() {
  const router = useRouter()
  const taskId = router.params.id || ''

  const [task, setTask] = useState<AnalysisTask | undefined>()
  /** loading 不等于“没查到”，分开跟踪避免永远卡在加载中 */
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const timer = useRef<any>(null)

  useEffect(() => {
    let stopped = false

    const poll = async () => {
      try {
        const latest = await fetchAnalysisTask(taskId)
        if (stopped) return

        if (!latest) {
          setError('分析任务不存在或已被删除')
          setLoading(false)
          return
        }

        setTask(latest)
        setLoading(false)

        // 未结束则继续轮询
        if (latest.status === 'pending' || latest.status === 'running') {
          timer.current = setTimeout(poll, POLL_INTERVAL)
        }
      } catch (err) {
        if (stopped) return
        setError((err as Error).message || '加载失败，请稍后重试')
        setLoading(false)
      }
    }
    poll()

    return () => {
      stopped = true
      if (timer.current) clearTimeout(timer.current)
    }
  }, [taskId])

  if (loading) {
    return <View className='report__loading'>加载中…</View>
  }

  if (error || !task) {
    return (
      <View className='report__error'>
        <Text className='report__error-icon'>⚠️</Text>
        <Text className='report__error-text'>{error || '分析任务不存在'}</Text>
        <View className='report__error-btn' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }

  const pending = task.status === 'pending' || task.status === 'running'

  return (
    <View className='report'>
      <NavBar title='分析报告' />
      {/* 状态条 */}
      <View className={`report__status is-${task.status}`}>
        <Text className='report__status-text'>
          {task.kind === 'action' ? '动作分析' : '比赛分析'} ·{' '}
          {STATUS_TEXT[task.status]}
        </Text>
        {pending && (
          <Text className='report__status-hint'>
            AI 正在处理，页面会自动刷新，可先去做别的事
          </Text>
        )}
        {task.status === 'failed' && (
          <Text className='report__status-hint'>{task.errorMsg || '分析失败'}</Text>
        )}
      </View>

      {pending && (
        <View className='report__skeleton'>
          <Text className='report__skeleton-icon'>🤖</Text>
          <Text className='report__skeleton-text'>
            {task.kind === 'action'
              ? '正在识别击球三阶段并生成标注教学图…'
              : '正在解析球员轨迹与回合数据…'}
          </Text>
        </View>
      )}

      {/* 动作分析结果 */}
      {task.kind === 'action' && task.status === 'done' && (
        <View>
          {/* 标注教学图 */}
          <View className='report__card'>
            <Text className='report__card-title'>标注教学图</Text>
            {task.outputImage ? (
              <Image
                className='report__image'
                src={task.outputImage}
                mode='widthFix'
                onClick={() =>
                  Taro.previewImage({
                    urls: [task.outputImage, task.inputImage].filter(Boolean)
                  })
                }
              />
            ) : (
              <View className='report__image-empty'>
                <Text className='report__image-empty-text'>
                  未生成标注图。需服务端配置具备图像生成能力的 Gemini 模型
                  （GEMINI_IMAGE_MODEL），当前仅返回文字点评。
                </Text>
              </View>
            )}
            {task.frameTime !== null && (
              <Text className='report__meta'>
                取自视频第 {task.frameTime.toFixed(1)} 秒
                {task.shotType ? ` · ${task.shotType}` : ''}
              </Text>
            )}
          </View>

          {/* 三阶段点评 */}
          {task.report && (
            <View>
              <View className='report__card'>
                <Text className='report__card-title'>总体评价</Text>
                <Text className='report__summary'>{task.report.summary}</Text>
              </View>

              {task.report.stages.map(stage => (
                <View key={stage.name} className='report__card'>
                  <Text className='report__card-title'>{stage.name}</Text>

                  {stage.issues.length > 0 && (
                    <View className='stage-block'>
                      <Text className='stage-block__label stage-block__label--bad'>
                        问题
                      </Text>
                      {stage.issues.map(text => (
                        <Text key={text} className='stage-block__item'>
                          · {text}
                        </Text>
                      ))}
                    </View>
                  )}

                  {stage.goods.length > 0 && (
                    <View className='stage-block'>
                      <Text className='stage-block__label stage-block__label--good'>
                        做得好
                      </Text>
                      {stage.goods.map(text => (
                        <Text key={text} className='stage-block__item'>
                          · {text}
                        </Text>
                      ))}
                    </View>
                  )}

                  {stage.advice.length > 0 && (
                    <View className='stage-block'>
                      <Text className='stage-block__label'>改进建议</Text>
                      {stage.advice.map(text => (
                        <Text key={text} className='stage-block__item'>
                          · {text}
                        </Text>
                      ))}
                    </View>
                  )}
                </View>
              ))}

              {task.report.drills.length > 0 && (
                <View className='report__card'>
                  <Text className='report__card-title'>针对性练习</Text>
                  {task.report.drills.map(text => (
                    <Text key={text} className='stage-block__item'>
                      · {text}
                    </Text>
                  ))}
                </View>
              )}
            </View>
          )}
        </View>
      )}

      {/* 比赛分析结果 */}
      {task.kind === 'match' && task.status === 'done' && task.metrics && (
        <View>
          <View className='report__card'>
            <Text className='report__card-title'>比赛数据</Text>
            <View className='metrics'>
              <View className='metrics__item'>
                <Text className='metrics__num'>{task.metrics.nearDistance}</Text>
                <Text className='metrics__label'>我的跑动(米)</Text>
              </View>
              <View className='metrics__item'>
                <Text className='metrics__num'>{task.metrics.nearMaxSpeed}</Text>
                <Text className='metrics__label'>最高速度(m/s)</Text>
              </View>
              <View className='metrics__item'>
                <Text className='metrics__num'>{task.metrics.bounces}</Text>
                <Text className='metrics__label'>弹跳点</Text>
              </View>
            </View>
            <View className='metrics metrics--sub'>
              <View className='metrics__item'>
                <Text className='metrics__sub-num'>{task.metrics.farDistance}</Text>
                <Text className='metrics__label'>对手跑动(米)</Text>
              </View>
              <View className='metrics__item'>
                <Text className='metrics__sub-num'>{task.metrics.duration}</Text>
                <Text className='metrics__label'>时长(秒)</Text>
              </View>
            </View>
          </View>

          {task.metrics.videoUrl && (
            <View className='report__card'>
              <Text className='report__card-title'>标注分析视频</Text>
              <Video className='report__video' src={task.metrics.videoUrl} controls />
            </View>
          )}

          {task.metrics.heatmapUrl ? (
            <View className='report__card'>
              <Text className='report__card-title'>位置热力图</Text>
              <Image
                className='report__image'
                src={task.metrics.heatmapUrl}
                mode='widthFix'
                onClick={() =>
                  Taro.previewImage({
                    urls: [
                      task.metrics!.heatmapUrl,
                      task.metrics!.scatterUrl
                    ].filter(Boolean)
                  })
                }
              />
            </View>
          ) : (
            <View className='report__card'>
              <Text className='report__card-title'>标注视频与热力图</Text>
              <Text className='report__meta'>
                需服务端部署 Good-Tennis 分析环境（Python + 模型权重，推荐 GPU）后生成
              </Text>
            </View>
          )}
        </View>
      )}

      {task.status === 'done' && (
        <View className='report__disclaimer'>
          AI 分析仅供参考，具体训练请结合教练意见
        </View>
      )}
    </View>
  )
}