/** 申请不等于成员；队长与管理员也是队内成员。 */
export function squadUrl(item: { id: string; applied?: boolean; member?: boolean; mine?: boolean; managed?: boolean }): string {
  const page = item.member || item.mine || item.managed ? 'home/index' : 'index'
  return `/pages/plaza/squad/${page}?id=${encodeURIComponent(item.id)}`
}

export function circleUrl(item: { id: string; joined: boolean }): string {
  return `/pages/plaza/circle/${item.joined ? 'home/index' : 'index'}?id=${encodeURIComponent(item.id)}`
}

export function matchesKeyword(keyword: string, fields: Array<string | undefined>): boolean {
  const query = keyword.trim().toLowerCase()
  return !query || fields.some(field => typeof field === 'string' && field.toLowerCase().includes(query))
}
