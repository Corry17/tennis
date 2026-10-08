const { test } = require('node:test')
const assert = require('node:assert/strict')
const { environment } = require('./helpers/load-service.cjs')
function descendants(node) {
  if (Array.isArray(node)) return node.flatMap(descendants)
  if (!node || typeof node !== 'object') return []
  return [node, ...descendants(node.props?.children)]
}
function text(node) {
  if (Array.isArray(node)) return node.map(text).join('')
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  return node?.props ? text(node.props.children) : ''
}

test('每条精选资讯点击后打开的文章与实际展示标题一致', () => {
  let url
  const env = environment({}, { navigateTo: value => { url = value.url } })
  const { SPORTS } = env.load('src/constants/plaza.ts')
  const Headlines = env.load('src/pages/plaza/components/Headlines.tsx').default
  const service = env.load('src/services/plazaFeed.ts')
  const nodes = descendants(Headlines({ sport: SPORTS[0], onTapItem: () => {} }))
  const banners = nodes.filter(n => n.props?.className === 'banner__item')
  assert.ok(banners.length > 1)
  for (const banner of banners) {
    const title = descendants(banner).find(n => n.props?.className === 'banner__title')
    banner.props.onClick()
    const id = new URL('http://local' + url).searchParams.get('id')
    assert.equal(service.getHeadlineById('tennis', '网球', '🎾', id).title, text(title))
  }
})

test('底部导航保留五个目的地，当前项重复点击不堆叠页面栈', () => {
  const visited = []
  const env = environment({}, { redirectTo: value => visited.push(value.url) })
  const TabBar = env.load('src/components/TabBar/index.tsx').default
  const buttons = descendants(TabBar({ current: 'home' })).filter(n => n.type === 'Button')
  assert.equal(buttons.length, 5)
  buttons[2].props.onClick()
  assert.equal(visited.length, 0)
  buttons[0].props.onClick()
  assert.deepEqual(visited, ['/pages/plaza/index'])
})
