import { NestFactory } from '@nestjs/core'
import { ValidationPipe } from '@nestjs/common'

import { AppModule } from './app.module'
import { ResponseInterceptor } from './common/response.interceptor'
import { AllExceptionsFilter } from './common/exception.filter'

async function bootstrap() {
  const app = await NestFactory.create(AppModule)

  // 小程序请求不带 Origin 限制，但本地 H5 预览需要 CORS
  app.enableCors({ origin: true, credentials: true })

  app.setGlobalPrefix('api')

  // DTO 校验：剔除未声明字段，类型自动转换
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true
    })
  )

  // 统一响应体 { code, message, data } 与异常格式，与客户端 utils/request.ts 约定一致
  app.useGlobalInterceptors(new ResponseInterceptor())
  app.useGlobalFilters(new AllExceptionsFilter())

  const port = process.env.PORT || 3000
  await app.listen(port)
  console.log(`[server] listening on http://localhost:${port}/api`)
}

bootstrap()
