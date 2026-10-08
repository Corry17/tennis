import { Body, Controller, Post } from '@nestjs/common'

import { AuthService } from './auth.service'
import { LoginDto } from './dto/login.dto'

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** POST /api/auth/login */
  @Post('login')
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto)
  }

  /**
   * POST /api/auth/logout
   * JWT 无状态，服务端不需要额外处理；如需强制失效可在此写入黑名单（Redis）。
   */
  @Post('logout')
  logout() {
    return null
  }
}
