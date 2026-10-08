import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException
} from '@nestjs/common'

import { GrowthService } from '../growth/growth.service'
import { PrismaService } from '../prisma/prisma.service'
import { CreateFolderDto, RenameFolderDto } from './dto/folder.dto'
import { CreateMediaDto } from './dto/media.dto'

/** 默认文件夹名：用户首次进入素材库时自动创建，上传未选文件夹时落入此处 */
export const DEFAULT_FOLDER_NAME = '网球高手'

@Injectable()
export class MediaService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly growth: GrowthService
  ) {}

  /** 取用户的默认文件夹，不存在则创建 */
  async ensureDefaultFolder(userId: string) {
    const existing = await this.prisma.mediaFolder.findFirst({
      where: { userId, isDefault: true }
    })
    if (existing) return existing

    return this.prisma.mediaFolder.create({
      data: {
        userId,
        name: DEFAULT_FOLDER_NAME,
        isDefault: true,
        sort: 0
      }
    })
  }

  /** GET /media/folders —— 文件夹列表（含媒体数量与封面） */
  async listFolders(userId: string) {
    await this.ensureDefaultFolder(userId)

    const folders = await this.prisma.mediaFolder.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { sort: 'asc' }, { createdAt: 'asc' }],
      include: {
        medias: {
          where: { deletedAt: null },
          orderBy: { createdAt: 'desc' },
          take: 1
        },
        _count: { select: { medias: { where: { deletedAt: null } } } }
      }
    })

    return folders.map(folder => ({
      id: folder.id,
      name: folder.name,
      isDefault: folder.isDefault,
      count: folder._count.medias,
      // 用最新一条媒体作为文件夹封面
      cover: folder.medias[0]?.cover || folder.medias[0]?.url || ''
    }))
  }

  /** POST /media/folders */
  async createFolder(userId: string, dto: CreateFolderDto) {
    const name = dto.name.trim()
    const duplicated = await this.prisma.mediaFolder.findFirst({
      where: { userId, name }
    })
    if (duplicated) throw new BadRequestException('已存在同名文件夹')

    const count = await this.prisma.mediaFolder.count({ where: { userId } })
    return this.prisma.mediaFolder.create({
      data: { userId, name, sort: count }
    })
  }

  /** PUT /media/folders/:id —— 默认文件夹不可改名 */
  async renameFolder(userId: string, id: string, dto: RenameFolderDto) {
    const folder = await this.requireOwnFolder(userId, id)
    if (folder.isDefault) {
      throw new BadRequestException('默认文件夹不可重命名')
    }
    const name = dto.name.trim()
    const duplicated = await this.prisma.mediaFolder.findFirst({
      where: { userId, name, id: { not: id } }
    })
    if (duplicated) throw new BadRequestException('已存在同名文件夹')

    return this.prisma.mediaFolder.update({ where: { id }, data: { name } })
  }

  /**
   * DELETE /media/folders/:id
   * 默认文件夹不可删除；删除自建文件夹时，里面的媒体移回默认文件夹，避免误删素材。
   */
  async deleteFolder(userId: string, id: string) {
    const folder = await this.requireOwnFolder(userId, id)
    if (folder.isDefault) {
      throw new BadRequestException('默认文件夹不可删除')
    }

    const fallback = await this.ensureDefaultFolder(userId)
    await this.prisma.$transaction([
      this.prisma.mediaItem.updateMany({
        where: { folderId: id },
        data: { folderId: fallback.id }
      }),
      this.prisma.mediaFolder.delete({ where: { id } })
    ])
    return null
  }

  /** GET /media/items?folderId= —— 不传 folderId 时返回全部 */
  async listMedias(userId: string, folderId?: string) {
    if (folderId) await this.requireOwnFolder(userId, folderId)

    const rows = await this.prisma.mediaItem.findMany({
      where: { userId, deletedAt: null, ...(folderId ? { folderId } : {}) },
      orderBy: { createdAt: 'desc' },
      include: {
        analyses: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, kind: true, status: true }
        }
      }
    })
    return rows.map(row => this.toClient(row))
  }

  /** GET /media/items/:id */
  async getMedia(userId: string, id: string) {
    const media = await this.prisma.mediaItem.findFirst({
      where: { id, userId, deletedAt: null },
      include: {
        analyses: {
          orderBy: { createdAt: 'desc' },
          select: { id: true, kind: true, status: true }
        }
      }
    })
    if (!media) throw new NotFoundException('媒体不存在或已被删除')
    return this.toClient(media)
  }

  /**
   * POST /media/items —— 登记已直传 OSS 的媒体。
   * 未指定 folderId 时自动落入默认文件夹「网球高手」。
   */
  async createMedia(userId: string, dto: CreateMediaDto) {
    let folderId = dto.folderId
    if (folderId) {
      await this.requireOwnFolder(userId, folderId)
    } else {
      folderId = (await this.ensureDefaultFolder(userId)).id
    }

    const media = await this.prisma.mediaItem.create({
      data: {
        userId,
        folderId,
        type: dto.type,
        url: dto.url,
        cover: dto.cover ?? '',
        title: dto.title ?? '',
        duration: dto.duration ?? 0,
        size: dto.size ?? 0
      },
      include: { analyses: true }
    })

    // 上传素材意味着今天打了球，自动补一条打卡（已有手动打卡则不覆盖）
    if (dto.recordActivity !== false) {
      await this.growth.autoCheckIn(userId).catch(() => undefined)
    }

    return this.toClient(media)
  }

  /** PUT /media/items/:id/folder —— 移动到其它文件夹 */
  async moveMedia(userId: string, id: string, folderId: string) {
    await this.requireOwnMedia(userId, id)
    await this.requireOwnFolder(userId, folderId)
    const media = await this.prisma.mediaItem.update({
      where: { id },
      data: { folderId },
      include: { analyses: true }
    })
    return this.toClient(media)
  }

  /** DELETE /media/items/:id —— 软删除，OSS 文件由清理任务回收 */
  async deleteMedia(userId: string, id: string) {
    await this.requireOwnMedia(userId, id)
    await this.prisma.mediaItem.update({
      where: { id },
      data: { deletedAt: new Date() }
    })
    return null
  }

  private async requireOwnFolder(userId: string, id: string) {
    const folder = await this.prisma.mediaFolder.findUnique({ where: { id } })
    if (!folder) throw new NotFoundException('文件夹不存在')
    if (folder.userId !== userId) throw new ForbiddenException('无权访问该文件夹')
    return folder
  }

  private async requireOwnMedia(userId: string, id: string) {
    const media = await this.prisma.mediaItem.findFirst({
      where: { id, deletedAt: null }
    })
    if (!media) throw new NotFoundException('媒体不存在或已被删除')
    if (media.userId !== userId) throw new ForbiddenException('无权访问该媒体')
    return media
  }

  private toClient(row: any) {
    return {
      id: row.id,
      folderId: row.folderId,
      type: row.type,
      url: row.url,
      cover: row.cover,
      title: row.title,
      duration: row.duration,
      size: row.size,
      createdAt: row.createdAt,
      analyses: (row.analyses || []).map((item: any) => ({
        id: item.id,
        kind: item.kind,
        status: item.status
      }))
    }
  }
}
