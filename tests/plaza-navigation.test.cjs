const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment } = require('./helpers/load-service.cjs')
const load = () => environment().load('src/utils/plazaNavigation.ts')

test('申请小队不能进入队内主页，已入队和队长可以直达', () => {
  const api = load()
  assert.equal(typeof api.squadUrl, 'function', '缺少统一的成员状态路由')
  assert.equal(api.squadUrl({ id: 'q1', applied: true }), '/pages/plaza/squad/index?id=q1')
  assert.equal(api.squadUrl({ id: 'q1', member: true }), '/pages/plaza/squad/home/index?id=q1')
  assert.equal(api.squadUrl({ id: 'q1', mine: true }), '/pages/plaza/squad/home/index?id=q1')
})

test('圈子已加入进入主页，未加入进入介绍；参数编码', () => {
  const api = load()
  assert.equal(api.circleUrl({ id: 'c1', joined: true }), '/pages/plaza/circle/home/index?id=c1')
  assert.equal(api.circleUrl({ id: 'c1', joined: false }), '/pages/plaza/circle/index?id=c1')
  assert.ok(api.squadUrl({ id: 'q&2', member: true }).endsWith('q%262'))
})

test('搜索忽略大小写和两端空白，兼容缺失字段', () => {
  const api = load()
  assert.equal(api.matchesKeyword(' gt-1024 ', ['南山小队', 'GT-1024']), true)
  assert.equal(api.matchesKeyword('反手', ['正手研究', undefined]), false)
  assert.equal(api.matchesKeyword('', [undefined]), true)
})
