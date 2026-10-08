import Taro from '@tarojs/taro'

import {
  apiCreateActionAnalysis,
  apiCreateFrames,
  apiCreateMatchAnalysis,
  apiGetAnalysisTask,
  apiGetAnalysisTasks,
  CandidateFrame
} from '../api/analysis'
import { USE_MOCK } from '../config'
import type { AnalysisTask } from '../types/media'
import { attachAnalysis, fetchMedia, updateAnalysisRef } from './media'

export type { CandidateFrame }

/**
 * 为视频抽一组候选帧，用户在九宫格里选“哪一帧要分析”。
 * 取代了旧的“边播放边取当前进度”做法 —— 小程序本来就拿不到视频画面。
 */
export async function fetchCandidateFrames(
  mediaId: string,
  count = 9
): Promise<CandidateFrame[]> {
  if (!USE_MOCK) return apiCreateFrames(mediaId, count)

  // mock 环境无 ffmpeg，只能按时长给出时间点占位，无缩略图
  const media = await fetchMedia(mediaId)
  const duration = media?.duration && media.duration > 0 ? media.duration : 30
  const start = duration * 0.05
  const step = (duration * 0.9) / Math.max(1, count - 1)
  return Array.from({ length: count }, (_, i) => ({
    time: Number((start + step * i).toFixed(2)),
    url: ''
  }))
}

const KEY_TASKS = 'tennis_analysis_tasks'

function readTasks(): AnalysisTask[] {
  return Taro.getStorageSync(KEY_TASKS) || []
}

function writeTasks(tasks: AnalysisTask[]) {
  Taro.setStorageSync(KEY_TASKS, tasks)
}

/**
 * 提交动作分析（Gemini）。
 * 服务端立即返回 pending 任务，客户端拿 id 轮询 —— 图生图通常耗时 10~60 秒。
 */
export async function createActionAnalysis(params: {
  mediaId: string
  shotType?: string
  /** 视频截帧时间点（秒）；图片不需要 */
  frameTime?: number
}): Promise<string> {
  if (!USE_MOCK) {
    const res = await apiCreateActionAnalysis(params)
    return res.id
  }

  const media = await fetchMedia(params.mediaId)
  const id = `task_${Date.now()}`
  const task: AnalysisTask = {
    id,
    mediaId: params.mediaId,
    kind: 'action',
    status: 'running',
    shotType: params.shotType || '',
    frameTime: params.frameTime ?? null,
    // mock 模式没有真实截帧能力，直接沿用原媒体作为示意
    inputImage: media?.type === 'image' ? media.url : media?.cover || '',
    outputImage: '',
    report: null,
    metrics: null,
    errorMsg: null,
    createdAt: new Date().toISOString(),
    mediaUrl: media?.url || '',
    mediaType: media?.type || ''
  }
  writeTasks([task, ...readTasks()])
  attachAnalysis(params.mediaId, { id, kind: 'action', status: 'running' })

  // 模拟服务端异步返回，便于在没有后端时预览报告页
  setTimeout(() => finishMockAction(id, params.shotType), 2500)
  return id
}

/** 提交比赛分析（Good-Tennis） */
export async function createMatchAnalysis(mediaId: string): Promise<string> {
  if (!USE_MOCK) {
    const res = await apiCreateMatchAnalysis(mediaId)
    return res.id
  }

  const media = await fetchMedia(mediaId)
  const id = `task_${Date.now()}`
  const task: AnalysisTask = {
    id,
    mediaId,
    kind: 'match',
    status: 'running',
    shotType: '',
    frameTime: null,
    inputImage: '',
    outputImage: '',
    report: null,
    metrics: null,
    errorMsg: null,
    createdAt: new Date().toISOString(),
    mediaUrl: media?.url || '',
    mediaType: media?.type || ''
  }
  writeTasks([task, ...readTasks()])
  attachAnalysis(mediaId, { id, kind: 'match', status: 'running' })

  setTimeout(() => finishMockMatch(id), 3000)
  return id
}

/** 查询任务（客户端定时轮询直到 done/failed） */
export async function fetchAnalysisTask(
  id: string
): Promise<AnalysisTask | undefined> {
  if (!USE_MOCK) return apiGetAnalysisTask(id)
  return readTasks().find(task => task.id === id)
}

export async function fetchAnalysisTasks(): Promise<AnalysisTask[]> {
  if (!USE_MOCK) return apiGetAnalysisTasks()
  return readTasks()
}

/* ---------------- mock 结果生成 ---------------- */

function finishMockAction(id: string, shotType?: string) {
  const tasks = readTasks()
  const task = tasks.find(item => item.id === id)
  if (!task) return

  task.status = 'done'
  task.report = {
    summary: `${shotType || '击球'}整体框架可用，主要问题集中在引拍时机与重心转移。`,
    stages: [
      {
        name: '准备阶段',
        issues: ['引拍偏晚，对手击球后才开始转肩', '重心偏后，未形成前压'],
        goods: ['握拍方式正确', '双眼盯球稳定'],
        advice: ['对手击球瞬间即完成转肩引拍', '准备时屈膝下沉，重心落在前脚掌']
      },
      {
        name: '击球阶段',
        issues: ['击球点偏后，靠近身体'],
        goods: ['拍面控制稳定，未出现明显翻腕'],
        advice: ['把击球点提前到身体侧前方约一臂距离', '击球时保持手腕固定']
      },
      {
        name: '结束阶段',
        issues: [],
        goods: ['随挥完整，收拍到对侧肩上方'],
        advice: ['保持现有随挥习惯，注意击球后快速回位']
      }
    ],
    drills: [
      '定点喂球练引拍时机：教练报数即引拍，30 球一组',
      '影子挥拍练重心转移：后脚蹬地前移，每组 20 次'
    ]
  }
  // mock 环境无法真的生成标注图，留空由报告页给出说明
  task.outputImage = ''
  writeTasks(tasks)
  updateAnalysisRef(id, 'done')
}

function finishMockMatch(id: string) {
  const tasks = readTasks()
  const task = tasks.find(item => item.id === id)
  if (!task) return

  task.status = 'done'
  task.metrics = {
    videoUrl: '',
    heatmapUrl: '',
    scatterUrl: '',
    duration: 128,
    bounces: 42,
    nearDistance: 1264,
    farDistance: 1180,
    nearMaxSpeed: 4.6
  }
  writeTasks(tasks)
  updateAnalysisRef(id, 'done')
}
