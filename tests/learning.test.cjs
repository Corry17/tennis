const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const setup = initial => {
  const env = environment({ tennis_session: session, ...initial })
  return { ...env, api: env.load('src/services/learning.ts') }
}

// 这些测试拦截：重建集合造成数据丢失、书签被当成视频播放、引用被误删除、非法输入入库。
test('预置集合可隐藏但不可删除，隐藏状态刷新后保留', () => {
  const { api } = setup()
  assert.equal(typeof api.getLearningLibrary, 'function', '缺少个人学习集合服务')
  const first = api.getLearningLibrary().collections[0]
  assert.throws(() => api.deleteLearningCollection(first.id), /预置/)
  api.updateLearningCollection(first.id, { hidden: true })
  assert.equal(api.getLearningLibrary().collections[0].hidden, true)
})

test('自定义集合校验重复名称并可重命名、置顶', () => {
  const { api } = setup()
  const custom = api.createLearningCollection('步法')
  assert.throws(() => api.createLearningCollection(' 步法 '), /同名/)
  api.updateLearningCollection(custom.id, { name: '双打步法', cover: '步', pinned: true })
  assert.equal(api.getLearningLibrary().collections[0].name, '双打步法')
  assert.equal(api.getLearningLibrary().collections[0].cover, '步')
})

test('链接仅接受 http/https 书签，不把第三方网页识别为直链视频', () => {
  const { api } = setup()
  const id = api.getLearningLibrary().collections[0].id
  for (const url of ['javascript:alert(1)', 'file:///a.mp4', 'https://', 'https://u:p@example.com/a']) {
    assert.throws(() => api.addLearningItem({ collectionId: id, title: '测试', kind: 'bookmark', url }), /链接/)
  }
  const item = api.addLearningItem({ collectionId: id, title: '发球教程', kind: 'bookmark', url: 'https://www.bilibili.com/video/BVexample' })
  assert.equal(item.kind, 'bookmark')
  assert.equal(api.getLearningLibrary().items.length, 1)
})

test('移动和复制收藏、编辑笔记后重读仍一致，删除集合保留原素材', () => {
  const { api, taro } = setup({ tennis_media_items: [{ id: 'owned-video', type: 'video', url: 'blob:test', title: '对拉' }] })
  const a = api.getLearningLibrary().collections[0].id
  const b = api.createLearningCollection('复盘').id
  const item = api.addLearningItem({ collectionId: a, title: '对拉', kind: 'media', mediaId: 'owned-video' })
  assert.throws(() => api.addLearningItem({ collectionId: a, title: '重复', kind: 'media', mediaId: 'owned-video' }), /已收藏/)
  api.updateLearningItem(item.id, { title: '正手对拉', note: '注意转肩', tags: ['正手'], position: 12.5 })
  const copy = api.transferLearningItem(item.id, b, true)
  assert.notEqual(copy.id, item.id)
  api.transferLearningItem(item.id, b, false)
  assert.equal(api.getLearningLibrary().items.filter(i => i.collectionId === a).length, 0)
  api.deleteLearningCollection(b)
  assert.equal(api.getLearningLibrary().items.length, 0)
  assert.equal(taro.getStorageSync('tennis_media_items').length, 1)
})

test('无效进度、空标题、未登录和存储失败不伪报保存成功', () => {
  const { api, taro } = setup()
  const c = api.getLearningLibrary().collections[0].id
  assert.throws(() => api.addLearningItem({ collectionId: c, title: ' ', kind: 'bookmark', url: 'https://example.org' }), /标题/)
  const item = api.addLearningItem({ collectionId: c, title: '学习', kind: 'bookmark', url: 'https://example.org' })
  assert.throws(() => api.updateLearningItem(item.id, { position: -1 }), /进度/)
  taro.removeStorageSync('tennis_session')
  assert.throws(() => api.createLearningCollection('访客'), /登录/)
  taro.setStorageSync('tennis_session', session)
  taro.setStorageSync = () => { throw new Error('quota') }
  assert.throws(() => api.createLearningCollection('无空间'), /保存/)
})

test('上传学习视频不冒充一次打球，普通训练上传仍自动打卡', async () => {
  const env = environment({ tennis_session: session })
  const media = env.load('src/services/media.ts')
  await media.uploadMedia({ filePath: 'blob:lesson', type: 'video', recordActivity: false })
  assert.equal(env.taro.getStorageSync('tennis_check_ins'), undefined)
  await media.uploadMedia({ filePath: 'blob:training', type: 'video' })
  assert.equal(env.taro.getStorageSync('tennis_check_ins').length, 1)
})

test('移动到当前集合保持收藏不变', () => {
  const { api } = setup()
  const c = api.getLearningLibrary().collections[0].id
  const item = api.addLearningItem({ collectionId: c, title: '书签', kind: 'bookmark', url: 'https://example.org' })
  api.transferLearningItem(item.id, c, false)
  assert.equal(api.getLearningLibrary().items.length, 1)
})

test('旧缓存类型错误不崩溃，移除收藏不会重新生成示例视频', () => {
  const { api } = setup({ tennis_learning_v1: { collections: null, items: [null, {}] } })
  assert.equal(api.getLearningLibrary().collections.length, 6)
  assert.deepEqual(api.getLearningLibrary().items, [])
  const c = api.getLearningLibrary().collections[0].id
  const item = api.addLearningItem({ collectionId: c, title: '书签', kind: 'bookmark', url: 'https://example.org' })
  api.removeLearningItem(item.id)
  assert.deepEqual(api.getLearningLibrary().items, [])
})
