const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const future = new Date(2035, 1, 2, 18).getTime()
const row = overrides => ({ id: 'test-match', author: '发起人', avatar: '发', organizerId: 'other', sport: '网球', city: '深圳', court: '测试球场', time: '2035-02-02 18:00–20:00', startsAt: future, endsAt: future + 7200000, type: '双打', level: '不限', slots: 2, signed: 1, desc: '', fee: 'AA', status: 'open', joined: false, createdAt: '2030-01-01', members: [], messages: [], ...overrides })
const setup = (rows = [row()], extra = {}) => {
  const env = environment({ tennis_session: session, tennis_profile: { nickname: '测试球友' }, tennis_meetups: rows, ...extra })
  return { ...env, api: env.load('src/services/meetup.ts') }
}

test('报名只是申请，不计入确认人数；可以撤回并在重读后保持', () => {
  const { api } = setup()
  api.toggleMeetupJoin('test-match')
  let meetup = api.getMeetups('网球')[0]
  assert.equal(meetup.application, 'pending')
  assert.equal(meetup.joined, false)
  assert.equal(meetup.signed, 1)
  api.toggleMeetupJoin('test-match')
  meetup = api.getMeetups('网球')[0]
  assert.equal(meetup.application, 'none')
})

test('发起人确认报名后更新名额并自动满员，重复确认不重复计数', () => {
  const { api } = setup([row({ organizerId: 'self', members: [{ userId: 'guest', nickname: '球友甲', status: 'pending' }] })])
  assert.equal(typeof api.reviewMeetupApplication, 'function', '缺少报名审核')
  api.reviewMeetupApplication('test-match', 'guest', true)
  assert.equal(api.getMeetups('网球')[0].signed, 2)
  assert.equal(api.getMeetups('网球')[0].status, 'closed')
  api.reviewMeetupApplication('test-match', 'guest', true)
  assert.equal(api.getMeetups('网球')[0].signed, 2)
})

test('已确认成员退出释放名额，重复点击不能突破名额约束', () => {
  const { api } = setup([row({ members: [{ userId: 'self', nickname: '我', status: 'confirmed' }] })])
  assert.equal(api.getMeetups('网球')[0].status, 'closed')
  api.toggleMeetupJoin('test-match')
  assert.equal(api.getMeetups('网球')[0].signed, 1)
  assert.equal(api.getMeetups('网球')[0].status, 'open')
})

test('满员、取消、过期、未登录均不能报名，不存在的id报错', () => {
  for (const overrides of [{ members: [{ userId: 'guest', nickname: '球友', status: 'confirmed' }] }, { status: 'cancelled' }, { startsAt: 1, endsAt: 2 }]) {
    const { api } = setup([row(overrides)])
    assert.throws(() => api.toggleMeetupJoin('test-match'), /满员|取消|结束|开始/)
  }
  const { api, taro } = setup()
  assert.throws(() => api.toggleMeetupJoin('missing'), /不存在/)
  taro.removeStorageSync('tennis_session')
  assert.throws(() => api.toggleMeetupJoin('test-match'), /登录/)
})

test('非发起人不能取消或审核；发起人拒绝保留状态与通知记录', () => {
  const { api } = setup()
  assert.throws(() => api.cancelMeetup('test-match'), /发起人/)
  assert.throws(() => api.reviewMeetupApplication('test-match', 'guest', true), /发起人/)
  const mine = setup([row({ organizerId: 'self', members: [{ userId: 'guest', nickname: '球友', status: 'pending' }] })]).api
  mine.reviewMeetupApplication('test-match', 'guest', false)
  assert.equal(mine.getMeetups('网球')[0].members[0].status, 'rejected')
  mine.cancelMeetup('test-match')
  assert.equal(mine.getMeetups('网球')[0].status, 'cancelled')
  assert.ok(mine.getMeetups('网球')[0].messages.some(m => m.system))
})

test('发布验证时段、人数、登录，读取真实昵称且自己不能退出自己发起的约球', () => {
  const { api } = setup([])
  const data = { sport: '网球', city: '深圳', court: '测试球场', date: '2035-02-02', startTime: '18:00', endTime: '20:00', type: '单打', level: '3.0', slots: 2, desc: '', fee: 'AA' }
  for (const patch of [{ slots: 0 }, { slots: 2.5 }, { slots: 101 }, { endTime: '17:00' }, { date: '2035-02-30' }, { court: ' ' }]) {
    assert.throws(() => api.createMeetup({ ...data, ...patch }), /人数|时间|日期|球场/)
  }
  const created = api.createMeetup(data)
  assert.equal(created.author, '测试球友')
  assert.equal(created.signed, 1)
  assert.equal(api.getMeetups('网球', '北京').length, 0)
  assert.throws(() => api.toggleMeetupJoin(created.id), /发起人/)
})

test('仅确认参加者可以发队内留言，重读消息保留；取消后只读', () => {
  const { api } = setup()
  assert.throws(() => api.sendMeetupMessage('test-match', '你好'), /确认/)
  const mine = setup([row({ organizerId: 'self' })]).api
  mine.sendMeetupMessage('test-match', '我到了')
  assert.equal(mine.getMeetups('网球')[0].messages.at(-1).content, '我到了')
  assert.throws(() => mine.sendMeetupMessage('test-match', ' '), /内容/)
  mine.cancelMeetup('test-match')
  assert.throws(() => mine.sendMeetupMessage('test-match', '收到'), /取消/)
})

test('损坏缓存不崩溃，空列表不反复灌入示例，存储写失败抛错', () => {
  const { api, taro } = setup([], { tennis_meetup_joined: {} })
  assert.deepEqual(api.getMeetups('全部'), [])
  taro.setStorageSync('tennis_meetups', [null, {}, row()])
  assert.equal(api.getMeetups('全部').length, 1)
  taro.setStorageSync = () => { throw new Error('quota') }
  assert.throws(() => api.toggleMeetupJoin('test-match'), /保存/)
})
