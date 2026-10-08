import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger
} from '@nestjs/common'
import { Response } from 'express'

/**
 * 统一异常输出。
 * HTTP 状态码照常返回，同时在响应体里给出业务 code，
 * 客户端 utils/request.ts 依据 code=401 触发重新登录。
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Exception')

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()

    const status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR

    let message = '服务异常，请稍后重试'
    if (exception instanceof HttpException) {
      const res = exception.getResponse() as any
      message = Array.isArray(res?.message)
        ? res.message[0]
        : res?.message || exception.message
    } else {
      this.logger.error(exception)
    }

    response.status(status).json({ code: status, message, data: null })
  }
}
