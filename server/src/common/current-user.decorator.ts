import { createParamDecorator, ExecutionContext } from '@nestjs/common'

import { AuthedRequest } from './auth.guard'

/** 控制器里用 @CurrentUser() userId: string 直接取当前登录用户 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): string => {
    const request = ctx.switchToHttp().getRequest<AuthedRequest>()
    return request.user?.userId
  }
)
