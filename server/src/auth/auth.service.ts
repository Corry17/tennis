import { HttpException, HttpStatus, Injectable, Logger } from '@nestjs/common'
import { ConfigService } from '@nestjs/config'
import { JwtService } from '@nestjs/jwt'

import { PrismaService } from '../prisma/prisma.service'
import { LoginDto } from './dto/login.dto'

@Injectable()
export class AuthService {
  private readonly logger = new Logger('AuthService')

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService
  ) {}

  /**
   * 小程序登录：用临时 code 换取平台唯一标识 openid，
   * 首次登录自动建号，之后按 openid 找回同一账号。
   */
  async login(dto: LoginDto) {
    const openid = await this.resolveOpenid(dto.platform, dto.code)
    const field = dto.platform === 'alipay' ? 'openidAlipay' : 'openidWeapp'

    let user = await this.prisma.user.findFirst({
      where: { [field]: openid },
      include: { profile: true }
    })

    if (!user) {
      user = await this.prisma.user.create({
        data: { [field]: openid },
        include: { profile: true }
      })
      this.logger.log(`new user created: ${user.id} (${dto.platform})`)
    } else if (user.deletedAt) {
      // 注销后重新登录：恢复账号，但资料已在注销时清除
      user = await this.prisma.user.update({
        where: { id: user.id },
        data: { deletedAt: null },
        include: { profile: true }
      })
    }

    const expiresIn = this.config.get<string>('JWT_EXPIRES_IN') || '7d'
    const token = await this.jwt.signAsync({
      userId: user.id,
      platform: dto.platform
    })

    return {
      token,
      expiresIn: this.toSeconds(expiresIn),
      profileCompleted: this.isProfileComplete(user.profile)
    }
  }

  /**
   * code 换 openid。
   *
   * 说明：这里预留了两端的换取入口。
   * - 微信：GET https://api.weixin.qq.com/sns/jscode2session
   * - 支付宝：alipay.system.oauth.token 接口
   * 未配置 AppID/Secret 时（本地开发）退化为按 code 派生的稳定假 openid，
   * 便于在没有小程序资质的情况下先跑通全链路。
   */
  private async resolveOpenid(platform: string, code: string): Promise<string> {
    if (platform === 'weapp') {
      const appid = this.config.get<string>('WEAPP_APPID')
      const secret = this.config.get<string>('WEAPP_SECRET')
      if (!appid || !secret) return this.devOpenid(platform, code)

      const url =
        `https://api.weixin.qq.com/sns/jscode2session?appid=${appid}` +
        `&secret=${secret}&js_code=${code}&grant_type=authorization_code`
      const res = await fetch(url)
      const data = (await res.json()) as { openid?: string; errmsg?: string }
      if (!data.openid) {
        throw new HttpException(
          `微信登录失败：${data.errmsg || '未知错误'}`,
          HttpStatus.BAD_REQUEST
        )
      }
      return data.openid
    }

    if (platform === 'alipay') {
      const appid = this.config.get<string>('ALIPAY_APPID')
      const privateKey = this.config.get<string>('ALIPAY_PRIVATE_KEY')
      if (!appid || !privateKey) return this.devOpenid(platform, code)
      // TODO: 接入 alipay-sdk 调用 alipay.system.oauth.token 换 user_id
      throw new HttpException(
        '支付宝登录尚未接入，请先配置 alipay-sdk',
        HttpStatus.NOT_IMPLEMENTED
      )
    }

    // h5 预览等非正式端
    return this.devOpenid(platform, code)
  }

  /** 本地开发用的稳定假 openid：同一 code 前缀映射到同一账号 */
  private devOpenid(platform: string, code: string): string {
    this.logger.warn(`使用开发模式 openid（未配置 ${platform} 凭证）`)
    return `dev_${platform}_${code}`.slice(0, 64)
  }

  private isProfileComplete(profile: any): boolean {
    if (!profile) return false
    return !!(
      profile.nickname &&
      profile.gender &&
      profile.years &&
      profile.hand &&
      profile.ntrp &&
      profile.region?.length
    )
  }

  /** 把 '7d' / '12h' / '3600' 之类的配置换算成秒 */
  private toSeconds(expiresIn: string): number {
    const match = /^(\d+)([smhd])?$/.exec(expiresIn.trim())
    if (!match) return 7 * 24 * 3600
    const value = Number(match[1])
    const unitMap: Record<string, number> = { s: 1, m: 60, h: 3600, d: 86400 }
    return value * (unitMap[match[2] || 's'] || 1)
  }
}
