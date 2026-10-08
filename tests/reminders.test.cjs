const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const at = (day, hour = 19, minute = 0) => new Date(2030, 0, day, hour, minute).getTime()
const rule = { frequency: 'daily', time: '19:00', weekdays: [], intervalDays: 2, startDate: '2030-01-01', message: '要打球啦！', enabled: true }
const setup = initial => {
  const env = environment({ tennis_session: session, ...initial })
  return { ...env, api: env.load('src/services/reminders.ts') }
}

test('每天提醒超过当天时刻时安排到次日', () => {
  const { api } = setup()
  assert.equal(typeof api.nextReminderAt, 'function', '缺少提醒排期')
  assert.equal(api.nextReminderAt(rule, at(1, 20)), at(2))
})

test('每周自选日和每N天以起始日期为锚点，而非固定毫秒累加', () => {
  const { api } = setup()
  // 2030-01-01 是周二，最近的周三为 01-02。
  assert.equal(api.nextReminderAt({ ...rule, frequency: 'weekly', weekdays: [3] }, at(1)), at(2))
  assert.equal(api.nextReminderAt({ ...rule, frequency: 'interval', intervalDays: 3 }, at(2)), at(4))
})

test('频率、星期、时间、日期和间隔的非法值无法保存', () => {
  const { api } = setup()
  for (const patch of [{ time: '25:00' }, { frequency: 'weekly', weekdays: [] }, { intervalDays: 0, frequency: 'interval' }, { startDate: '2030-02-30' }, { message: '' }]) {
    assert.throws(() => api.saveReminder({ ...rule, ...patch }, undefined, at(1, 18)), /时间|星期|日期|间隔|文案/)
  }
})

test('过期提醒只补提醒一次，确认后下一周期生效，暂停期间不触达', () => {
  const { api } = setup()
  const r = api.saveReminder(rule, undefined, at(1, 18))
  assert.equal(api.getDueReminders(at(1, 18)).length, 0)
  assert.equal(api.getDueReminders(at(4, 20)).length, 1)
  api.acknowledgeReminder(r.id, r.nextAt, at(4, 20))
  assert.equal(api.getDueReminders(at(4, 20)).length, 0)
  assert.equal(api.getReminders()[0].nextAt, at(5))
  api.toggleReminder(r.id, false, at(4, 20))
  assert.equal(api.getDueReminders(at(6)).length, 0)
  api.toggleReminder(r.id, true, at(6, 20))
  assert.equal(api.getReminders()[0].nextAt, at(7))
  api.deleteReminder(r.id)
  assert.equal(api.getReminders().length, 0)
})

test('编辑后的提醒不被旧弹窗确认误消费，重读兼容损坏缓存', () => {
  const { api } = setup({ tennis_reminders_v1: [null, { id: 'bad' }] })
  assert.equal(api.getReminders().length, 0)
  const r = api.saveReminder(rule, undefined, at(1, 18))
  api.saveReminder({ ...rule, time: '20:00' }, r.id, at(1, 18))
  api.acknowledgeReminder(r.id, r.nextAt, at(1, 19))
  assert.equal(api.getReminders()[0].nextAt, at(1, 20))
})

test('未登录不触达、不允许写，存储失败不会伪报成功', () => {
  const { api, taro } = setup()
  api.saveReminder(rule, undefined, at(1, 18))
  taro.removeStorageSync('tennis_session')
  assert.deepEqual(api.getDueReminders(at(1, 20)), [])
  assert.throws(() => api.saveReminder(rule), /登录/)
  taro.setStorageSync('tennis_session', session)
  taro.setStorageSync = () => { throw new Error('quota') }
  assert.throws(() => api.saveReminder(rule), /保存/)
})
