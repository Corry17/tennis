import { useEffect, useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Button, Image, Slider, Text, View } from '@tarojs/components'

import {
  CandidateFrame,
  fetchCandidateFrames
} from '../../../services/analysis'
import { fetchMedia } from '../../../services/media'
import { setDraft } from '../../../utils/analysisDraft'
import './index.scss'
import NavBar from '../../../components/NavBar'

/**
 * 选帧页：服务端按等间隔抽 9 张候选帧，用户点一张即可。
 * 不需要播放视频 —— 小程序拿不到 video 画面，这也是最初设计的错误所在。
 * 选好后还能用滑块微调到精确秒数。
 */
export default function AnalysisFrames() {
  const router = useRouter()
  const mediaId = router.params.mediaId || ''

  const [frames, setFrames] = useState<CandidateFrame[]>([])
  const [duration, setDuration] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [preview, setPreview] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    const load = async () => {
      try {
        const media = await fetchMedia(mediaId)
        setDuration(media?.duration || 0)
        const list = await fetchCandidateFrames(mediaId, 9)
        setFrames(list)
      } catch (err) {
        setError((err as Error).message || '候选帧加载失败')
      } finally {
        setLoading(false)
      }
    }
    load()
  }, [mediaId])

  const confirm = () => {
    if (selected === null) {
      Taro.showToast({ title: '请先选择一帧', icon: 'none' })
      return
    }
    setDraft({ frameTime: selected, framePreview: preview })
    Taro.navigateBack()
  }

  if (loading) {
    return <View className='frames__loading'>正在抽取候选画面…</View>
  }

  return (
    <>
      <NavBar title='选择帧' />
    <View className='frames'>
      {error ? (
        <View className='frames__error'>
          <Text className='frames__error-icon'>⚠️</Text>
          <Text className='frames__error-text'>{error}</Text>
          <Text className='frames__error-hint'>
            截帧由服务端 ffmpeg 完成，请确认服务端已安装 ffmpeg 且视频可访问
          </Text>
        </View>
      ) : (
        <View>
          <View className='frames__tip'>
            点选击球瞬间所在的画面，选中后可用下方滑块微调
          </View>

          <View className='frames__grid'>
            {frames.map(frame => (
              <View
                key={frame.time}
                className={`frame-cell ${selected === frame.time ? 'is-active' : ''}`}
                onClick={() => {
                  setSelected(frame.time)
                  setPreview(frame.url)
                }}
              >
                <View className='frame-cell__cover'>
                  {frame.url ? (
                    <Image className='frame-cell__img' src={frame.url} mode='aspectFill' />
                  ) : (
                    <Text className='frame-cell__placeholder'>🖼️</Text>
                  )}
                  <Text className='frame-cell__time'>{frame.time.toFixed(1)}s</Text>
                </View>
              </View>
            ))}
          </View>

          {!frames.some(f => f.url) && (
            <View className='frames__notice'>
              当前为演示数据，未生成真实缩略图（需服务端 ffmpeg）。
              选择时间点后仍可正常提交分析。
            </View>
          )}

          {/* 精确微调 */}
          {selected !== null && duration > 0 && (
            <View className='frames__fine'>
              <View className='frames__fine-head'>
                <Text className='frames__fine-label'>精确到</Text>
                <Text className='frames__fine-value'>{selected.toFixed(1)} 秒</Text>
              </View>
              <Slider
                min={0}
                max={Math.floor(duration)}
                step={1}
                value={Math.round(selected)}
                activeColor='#2E7D32'
                blockColor='#2E7D32'
                showValue={false}
                onChange={e => setSelected(e.detail.value)}
              />
              <View className='frames__fine-range'>
                <Text className='frames__fine-min'>0s</Text>
                <Text className='frames__fine-max'>{Math.floor(duration)}s</Text>
              </View>
            </View>
          )}
        </View>
      )}

      <View className='frames__footer'>
        <Button className='btn-primary' onClick={confirm}>
          {selected !== null ? `用第 ${selected.toFixed(1)} 秒这帧` : '选择一帧'}
        </Button>
      </View>
    </View>
  </>
  )
}