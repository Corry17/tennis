import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'

import {
  ANALYSIS_TEMPERATURE,
  buildImageAnnotationPrompt,
  buildTextReportPrompt
} from './prompts'

const API_BASE = 'https://generativelanguage.googleapis.com/v1beta'

interface GeminiPart {
  text?: string
  inlineData?: { mimeType: string; data: string }
}

interface GeminiResponse {
  candidates?: { content?: { parts?: GeminiPart[] } }[]
  error?: { message?: string }
}

/** 结构化文字点评（与 prompts.ts 里要求的 JSON 结构对应） */
export interface TextReport {
  summary: string
  stages: {
    name: string
    issues: string[]
    goods: string[]
    advice: string[]
  }[]
  drills: string[]
}

@Injectable()
export class GeminiService {
  private readonly logger = new Logger('GeminiService')

  constructor(private readonly config: ConfigService) {}

  private get apiKey(): string {
    const key = this.config.get<string>('GEMINI_API_KEY')
    if (!key) {
      throw new ServiceUnavailableException(
        'AI 分析暂不可用：服务端未配置 GEMINI_API_KEY'
      )
    }
    return key
  }

  /** 文字点评：用支持视觉的文本模型，输出结构化 JSON */
  async analyzeText(
    imageBuffer: Buffer,
    mimeType: string,
    shotType?: string
  ): Promise<TextReport> {
    const model =
      this.config.get<string>('GEMINI_TEXT_MODEL') || 'gemini-2.5-flash'

    const parts = await this.call(model, [
      { text: buildTextReportPrompt(shotType) },
      { inlineData: { mimeType, data: imageBuffer.toString('base64') } }
    ])

    const text = parts.map(p => p.text || '').join('').trim()
    return this.parseReport(text)
  }

  /**
   * 标注教学图：图生图，在原图上叠加红/绿标注。
   * 需要具备图像输出能力的模型（如 gemini-2.5-flash-image）。
   */
  async annotateImage(
    imageBuffer: Buffer,
    mimeType: string,
    shotType?: string
  ): Promise<{ buffer: Buffer; mimeType: string } | null> {
    const model =
      this.config.get<string>('GEMINI_IMAGE_MODEL') || 'gemini-2.5-flash-image'

    const parts = await this.call(model, [
      { text: buildImageAnnotationPrompt(shotType) },
      { inlineData: { mimeType, data: imageBuffer.toString('base64') } }
    ])

    const image = parts.find(p => p.inlineData?.data)
    if (!image?.inlineData) {
      this.logger.warn('图像模型未返回图片，仅返回了文字')
      return null
    }
    return {
      buffer: Buffer.from(image.inlineData.data, 'base64'),
      mimeType: image.inlineData.mimeType || 'image/png'
    }
  }

  /** 纯文本生成（周报点评等场景，不带图片） */
  async generateText(prompt: string): Promise<string> {
    const model =
      this.config.get<string>('GEMINI_TEXT_MODEL') || 'gemini-2.5-flash'
    const parts = await this.call(model, [{ text: prompt }])
    return parts
      .map(p => p.text || '')
      .join('')
      .trim()
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
  }

  /** 统一的 generateContent 调用 */
  private async call(model: string, parts: GeminiPart[]): Promise<GeminiPart[]> {
    const url = `${API_BASE}/models/${model}:generateContent`
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': this.apiKey
      },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { temperature: ANALYSIS_TEMPERATURE }
      })
    })

    const body = (await res.json()) as GeminiResponse
    if (!res.ok || body.error) {
      const message = body.error?.message || `HTTP ${res.status}`
      this.logger.error(`Gemini 调用失败 (${model}): ${message}`)
      throw new ServiceUnavailableException(`AI 分析失败：${message}`)
    }

    const resultParts = body.candidates?.[0]?.content?.parts
    if (!resultParts?.length) {
      throw new ServiceUnavailableException('AI 分析失败：模型未返回内容')
    }
    return resultParts
  }

  /** 模型有时会用 ```json 包裹，这里做容错解析 */
  private parseReport(text: string): TextReport {
    const cleaned = text
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/,'')
      .trim()

    try {
      const parsed = JSON.parse(cleaned)
      return {
        summary: parsed.summary || '',
        stages: Array.isArray(parsed.stages) ? parsed.stages : [],
        drills: Array.isArray(parsed.drills) ? parsed.drills : []
      }
    } catch {
      // 解析失败时不丢内容，整段塞进 summary 供前端原样展示
      this.logger.warn('文字点评 JSON 解析失败，回退为纯文本')
      return { summary: cleaned, stages: [], drills: [] }
    }
  }
}
