const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment, session } = require('./helpers/load-service.cjs')
const setup = overrides => {
  const env = environment({ tennis_session: session }, overrides)
  return { ...env, api: env.load('src/services/courts.ts') }
}

test('城市筛选不把深圳示例球场显示为其他城市，搜索可匹配名称地址', () => {
  const { api } = setup()
  assert.equal(typeof api.getCourts, 'function', '缺少球场业务服务')
  assert.equal(api.getCourts('北京').length, 0)
  assert.ok(api.getCourts('深圳市', '大沙河').every(c => c.city === '深圳' && c.name.includes('大沙河')))
  assert.ok(api.getCourts('深圳', '大沙河').length > 0)
})

test('收藏可取消、持久化；坏缓存不会崩溃', () => {
  const { api, taro } = setup()
  const c = api.getCourts('深圳')[0]
  taro.setStorageSync('tennis_court_favorites', {})
  api.toggleCourtFavorite(c.id)
  assert.equal(api.getCourts('深圳', '', true).length, 1)
  api.toggleCourtFavorite(c.id)
  assert.equal(api.getCourts('深圳', '', true).length, 0)
  assert.throws(() => api.toggleCourtFavorite('invalid'), /不存在/)
})

test('地图URL仅构造固定地图站点并编码名称，未知坐标由用户选点', async () => {
  let location
  const { api } = setup({ chooseLocation: async () => ({ name: '用户选择的场馆', address: '地图地址', latitude: 22.5, longitude: 113.9 }), openLocation: async data => { location = data } })
  const court = api.getCourts('深圳')[0]
  const result = await api.navigateCourt(court)
  assert.equal(result, 'opened')
  assert.equal(location.name, '用户选择的场馆')
  assert.equal(location.latitude, 22.5)
  assert.match(api.getCourtMapUrl(court), /^https:\/\/uri.amap.com\/search\?/)
  assert.ok(api.getCourtMapUrl(court).includes(encodeURIComponent(court.name)))
})

test('原生地图不支持时复制地址，但用户取消选择时不擅自复制', async () => {
  let copied = ''
  const { api } = setup({ chooseLocation: async () => { throw { errMsg: 'not supported' } }, setClipboardData: async ({ data }) => { copied = data } })
  const court = api.getCourts('深圳')[0]
  assert.equal(await api.navigateCourt(court), 'copied')
  assert.ok(copied.includes(court.address))
  const cancelled = setup({ chooseLocation: async () => { throw { errMsg: 'chooseLocation:fail cancel' } }, setClipboardData: async () => { throw Error('不应复制') } }).api
  assert.equal(await cancelled.navigateCourt(court), 'cancelled')
})
