const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment } = require('./helpers/load-service.cjs')

// 替换数据库和打卡存储边界，执行实际 MediaService 的业务分支。
test('服务端登记教学视频不写训练打卡，旧客户端保持原行为', async () => {
  const { MediaService } = environment().load('server/src/media/media.service.ts')
  const checkins = new Set()
  const stored = []
  const prisma = {
    mediaFolder: { findFirst: async () => ({ id: 'default' }) },
    mediaItem: { create: async ({ data }) => { const row = { ...data, id: String(stored.length), createdAt: new Date(), analyses: [] }; stored.push(row); return row } }
  }
  const service = new MediaService(prisma, { autoCheckIn: async userId => { checkins.add(userId) } })
  const payload = { type: 'video', url: 'https://example.org/owned.mp4', title: '自己的学习资料' }
  await service.createMedia('learner', { ...payload, recordActivity: false })
  assert.equal(stored.length, 1)
  assert.equal(checkins.size, 0)
  await service.createMedia('player', payload)
  assert.deepEqual([...checkins], ['player'])
})
