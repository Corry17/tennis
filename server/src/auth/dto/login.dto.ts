import { IsIn, IsNotEmpty, IsString } from 'class-validator'

export class LoginDto {
  /** 登录来源端 */
  @IsIn(['weapp', 'alipay', 'h5'])
  platform: string

  /** 微信 wx.login 的 code / 支付宝 my.getAuthCode 的 authCode */
  @IsString()
  @IsNotEmpty({ message: 'code 不能为空' })
  code: string
}
