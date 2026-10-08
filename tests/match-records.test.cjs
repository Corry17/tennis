const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const setup = () => environment({ tennis_session: session }).load('src/services/matchRecords.ts')
const record = { opponent: '球友甲', partner: '', date: '2026-01-01', court: '中心球场', format: 'singles', score: '6-4 6-3', result: 'win', note: '反手稳定' }

test('个人比赛独立存储，更新和删除后统计实时变化', () => {
  const api = setup()
  assert.equal(typeof api.saveMatchRecord, 'function', '缺少个人比赛记录功能')
  const first = api.saveMatchRecord(record)
  api.saveMatchRecord({ ...record, opponent: '球友乙', result: 'loss' })
  api.saveMatchRecord({ ...record, opponent: '球友丙', result: 'unfinished' })
  assert.deepEqual(api.matchSummary(api.getMatchRecords()), { wins: 1, losses: 1, unfinished: 1, winRate: 50 })
  api.saveMatchRecord({ ...record, result: 'loss', note: '已更正' }, first.id)
  assert.equal(api.getMatchRecords().find(r => r.id === first.id).note, '已更正')
  api.deleteMatchRecord(first.id)
  assert.equal(api.getMatchRecords().length, 2)
})

test('未完成比赛不计胜率，无正式比赛时胜率为空', () => {
  const api = setup()
  api.saveMatchRecord({ ...record, result: 'unfinished', score: '' })
  assert.equal(api.matchSummary(api.getMatchRecords()).winRate, null)
})

test('拒绝空对手、非法日期、未来比赛和空赛果，双打要求搭档', () => {
  const api = setup()
  for (const patch of [{ opponent: ' ' }, { date: '2026-02-30' }, { date: '2099-01-01' }, { score: '' }, { format: 'doubles', partner: '' }, { result: 'draw' }]) {
    assert.throws(() => api.saveMatchRecord({ ...record, ...patch }), /对手|日期|比分|搭档|结果/)
  }
})

test('损坏缓存过滤、未登录写入拒绝', () => {
  const env = environment({ tennis_matches_personal: [null, {}] })
  const api = env.load('src/services/matchRecords.ts')
  assert.deepEqual(api.getMatchRecords(), [])
  assert.throws(() => api.saveMatchRecord(record), /登录/)
})
