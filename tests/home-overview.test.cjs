const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const now = new Date(2026, 8, 2, 12).getTime()
const input = { loggedIn: true, checkIns: [], meetups: [], reminders: [], learning: { collections: [], items: [] } }
const api = () => environment().load('src/services/homeOverview.ts')

test('训练周历跨月从周一开始，重复日期只算一天、未来打卡不计入', () => {
  const service = api()
  assert.equal(typeof service.buildHomeOverview, 'function', '缺少首页聚合')
  const view = service.buildHomeOverview({ ...input, checkIns: [{ date: '2026-08-31', minutes: 60 }, { date: '2026-08-31', minutes: 60 }, { date: '2026-09-02', minutes: 30 }, { date: '2026-09-04', minutes: 90 }, { date: '2026-08-30', minutes: 80 }] }, now)
  assert.deepEqual(view.week.map(d => d.date), ['2026-08-31', '2026-09-01', '2026-09-02', '2026-09-03', '2026-09-04', '2026-09-05', '2026-09-06'])
  assert.equal(view.trainingDays, 2)
  assert.equal(view.trainingMinutes, 90)
  assert.equal(view.week[2].today, true)
  assert.equal(view.week[4].checked, false)
})

test('下一场只展示本人确认或发起的有效约球，不展示示例或待审核', () => {
  const service = api()
  const base = { court: '球场', status: 'open', startsAt: now + 10000, endsAt: now + 20000 }
  const view = service.buildHomeOverview({ ...input, meetups: [
    { ...base, id: 'pending', application: 'pending' },
    { ...base, id: 'cancelled', joined: true, status: 'cancelled' },
    { ...base, id: 'demo', joined: true, demo: true },
    { ...base, id: 'later', mine: true, startsAt: now + 15000 },
    { ...base, id: 'next', joined: true },
    { ...base, id: 'ended', joined: true, endsAt: now - 1 }
  ] }, now)
  assert.equal(view.nextMeetup.id, 'next')
  assert.equal(view.pendingApplications, 1)
})

test('待办合并未读到期提醒，最近学习排除隐藏集合，优先最近打开记录', () => {
  const view = api().buildHomeOverview({ ...input,
    reminders: [{ id: 'paused', enabled: false, nextAt: now - 1 }, { id: 'due', enabled: true, nextAt: now - 2 }, { id: 'future', enabled: true, nextAt: now + 10 }],
    learning: { collections: [{ id: 'visible', hidden: false }, { id: 'hidden', hidden: true }], items: [
      { id: 'hidden', collectionId: 'hidden', lastOpenedAt: now },
      { id: 'old', collectionId: 'visible', createdAt: now - 4, lastOpenedAt: now - 3 },
      { id: 'recent', collectionId: 'visible', createdAt: now - 20, lastOpenedAt: now - 1 }
    ] }
  }, now)
  assert.equal(view.nextReminder.id, 'due')
  assert.equal(view.overdueReminders, 1)
  assert.equal(view.recentLearning.id, 'recent')
})

test('游客不泄露本机日程或收藏；输入不全时保持安全空态', () => {
  const view = api().buildHomeOverview({ ...input, loggedIn: false, checkIns: [{ date: '2026-09-02', minutes: 20 }], meetups: [{ id: 'private', joined: true, endsAt: now + 1 }], reminders: [{ id: 'private', enabled: true, nextAt: now }], learning: { collections: [{ id: 'a' }], items: [{ id: 'private', collectionId: 'a' }] } }, now)
  assert.equal(view.trainingDays, 0)
  assert.equal(view.nextMeetup, null)
  assert.equal(view.recentLearning, null)
  assert.equal(view.nextReminder, null)
  assert.equal(api().buildHomeOverview({ loggedIn: true }, now).week.length, 7)
})

test('打开学习收藏记录最近访问时间，不改原创建时间和进度', () => {
  const env = environment({ tennis_session: session })
  const learning = env.load('src/services/learning.ts')
  const collectionId = learning.getLearningLibrary().collections[0].id
  const item = learning.addLearningItem({ collectionId, title: '正手', kind: 'bookmark', url: 'https://example.org/lesson' })
  assert.equal(typeof learning.markLearningOpened, 'function', '缺少最近学习记录')
  learning.markLearningOpened(item.id, now)
  const stored = learning.getLearningLibrary().items[0]
  assert.equal(stored.lastOpenedAt, now)
  assert.equal(stored.createdAt, item.createdAt)
  assert.equal(stored.position, 0)
})
