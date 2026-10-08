import { useState } from 'react'
import Taro, { useDidShow } from '@tarojs/taro'
import { Button, Input, Text, View } from '@tarojs/components'
import NavBar from '../../components/NavBar'
import AppIcon from '../../components/AppIcon'
import ScopeNotice from '../../components/ScopeNotice'
import { getCity } from '../../utils/storage'
import { ensureLogin } from '../../utils/auth'
import { goTab } from '../../utils/nav'
import { Court as CourtData, getCourts, navigateCourt, toggleCourtFavorite } from '../../services/courts'
import './index.scss'

export default function Court() {
  const [city, setCity] = useState(getCity)
  const [keyword, setKeyword] = useState('')
  const [favorites, setFavorites] = useState(false)
  const [lightsOnly, setLightsOnly] = useState(false)
  const [revision, setRevision] = useState(0)
  const [error, setError] = useState('')
  useDidShow(() => { setCity(getCity()); setRevision(v => v + 1) })
  const courts = getCourts(city, keyword, favorites).filter(c => !lightsOnly || c.lights)
  const navigate = async (court: CourtData) => {
    setError('')
    try {
      const result = await navigateCourt(court)
      if (result === 'copied') Taro.showToast({ title: '地图暂不可用，地址已复制', icon: 'none' })
    } catch { setError('无法打开地图或复制地址，请稍后重试') }
  }
  const favorite = (id: string) => {
    if (!ensureLogin('登录后收藏球场')) return
    try { toggleCourtFavorite(id); setRevision(revision + 1) } catch (err) { setError(err instanceof Error ? err.message : '收藏失败') }
  }

  return (
    <View className='ct-page'>
      <NavBar title='球场推荐' />

      <View className='ct-header'>
        <View><Text className='ct-header__title'>找块好场地。</Text><Text className='ct-header__desc'>{courts.length} 个匹配场馆</Text></View><Button className='ui-text-button' onClick={() => Taro.navigateTo({ url: '/pages/city/index' })}><AppIcon name='pin' size='sm' />{city}<AppIcon name='down' size='sm' /></Button>
      </View>

      <View className='biz-body'>
        <ScopeNotice summary='示例场馆 · 地址及价格待核实' detail='目前只有深圳的示例场馆数据。场地数量、价格和标签尚未核实，请在地图中确认真实位置与营业信息。' />
        <Input className='biz-input' placeholder='搜索球场名称或地址' value={keyword} onInput={e => setKeyword(e.detail.value)} />
        <View className='biz-row'><Button className={`biz-chip ${favorites ? 'is-selected' : ''}`} onClick={() => setFavorites(!favorites)}>{favorites ? '已选：我的收藏' : '我的收藏'}</Button><Button className={`biz-chip ${lightsOnly ? 'is-selected' : ''}`} onClick={() => setLightsOnly(!lightsOnly)}>{lightsOnly ? '已选：有灯光' : '有灯光'}</Button></View>
        {error && <Text className='biz-error'>{error}</Text>}
      </View>
      <View className='ct-list'>
        {!courts.length && <View className='biz-empty'>暂无匹配场馆，试试切换城市或清除筛选。</View>}
        {courts.map(court => (
          <View key={court.id} className='ct-card'>
            <View className='ct-card__head'>
              <View className='ct-card__icon'><AppIcon name='court' size='lg' /></View>
              <View className='ct-card__info'>
                <Text className='ct-card__name'>{court.name}</Text>
                <Text className='biz-meta'>示例场馆 · 信息待核实</Text>
              </View>
            </View>
            <Text className='ct-card__addr'>{court.address}</Text>
            <View className='ct-card__row'>
              <Text className='ct-card__detail'>{court.courts} 片场地</Text>
              <Text className='ct-card__detail'>{court.lights ? '有灯光' : '无灯光'}</Text>
              <Text className='ct-card__price'>{court.price}</Text>
            </View>
            <View className='ct-card__tags'>
              {court.tags.map(tag => <Text key={tag} className='ct-card__tag'>{tag}</Text>)}
            </View>
            <View className='biz-row'>
              <Button className='ui-text-button' onClick={() => navigate(court)}>{process.env.TARO_ENV === 'h5' ? '地图搜索' : '地图选点导航'}</Button>
              <Button className='ui-text-button' onClick={() => favorite(court.id)}>{court.favorite ? '取消收藏' : '收藏球场'}</Button>
              <Button className='biz-button' onClick={() => {
                if (!ensureLogin('登录后发起约球')) return
                try {
                  Taro.setStorageSync('tennis_meetup_court_draft', { name: court.name, city })
                  goTab('/pages/meetup/index')
                } catch { setError('无法保存约球草稿，请重试') }
              }}>在此约球</Button>
            </View>
          </View>
        ))}
      </View>
    </View>
  )
}