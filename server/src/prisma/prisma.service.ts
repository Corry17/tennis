import { Injectable, Logger, OnModuleInit } from '@nestjs/common'
import { PrismaClient } from '@prisma/client'

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleInit {
  private readonly logger = new Logger('PrismaService')

  async onModuleInit() {
    // Prisma 是懒连接的，这里预热连接失败不应阻塞服务启动，
    // 否则前端联调阶段没装数据库就完全起不来；真正的查询会在首次调用时重连。
    try {
      await this.$connect()
      this.logger.log('数据库连接成功')
    } catch (err) {
      this.logger.warn(
        `数据库连接失败，涉及数据库的接口将不可用：${(err as Error).message.split('\n')[0]}`
      )
    }
  }
}
