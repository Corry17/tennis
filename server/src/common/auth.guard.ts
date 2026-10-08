import {
  CanActivate,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from '@nestjs/common'
import { JwtService } from '@nestjs/jwt'
import { Request } from 'express'

export interface JwtPayload {
  userId: string
  platform: string
}

/** 携带登录用户信息的请求 */
export interface AuthedRequest extends Request {
  user: JwtPayload
}

/** 校验 Authorization: Bearer <token>，通过后把 userId 挂到 request.user */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>()
    const header = request.headers.authorization || ''
    const [scheme, token] = header.split(' ')

    if (scheme !== 'Bearer' || !token) {
      throw new UnauthorizedException('未登录或登录已过期')
    }

    try {
      request.user = await this.jwt.verifyAsync<JwtPayload>(token)
      return true
    } catch {
      throw new UnauthorizedException('登录已过期，请重新登录')
    }
  }
}

/**
 * 可选登录：有 token 就解析，没有也放行。
 * 用于广场列表这类「未登录可浏览，登录后额外返回 liked/mine 标记」的接口。
 */
@Injectable()
export class OptionalAuthGuard implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthedRequest>()
    const header = request.headers.authorization || ''
    const [scheme, token] = header.split(' ')

    if (scheme === 'Bearer' && token) {
      try {
        request.user = await this.jwt.verifyAsync<JwtPayload>(token)
      } catch {
        // token 失效也不拦截，当作游客处理
      }
    }
    return true
  }
}
