import { useState } from 'react'
import Taro from '@tarojs/taro'
import { Input, Text, View } from '@tarojs/components'

import { HOT_CITIES, RECOMMEND_CITIES } from '../../constants/plaza'
import { getCity, setCity } from '../../utils/storage'
import './index.scss'

export default function City() {
  const [current, setCurrent] = useState(() => getCity())
  const [keyword, setKeyword] = useState('')
  const [locating, setLocating] = useState(false)

  const pick = (city: string) => {
    setCurrent(city)
    setCity(city)
    Taro.navigateBack()
  }

  // 定位当前城市：授权后按经纬度逆地理编码（原型阶段仅演示授权流程）
  const locate = async () => {
    setLocating(true)
    try {
      const res = await Taro.getLocation({ type: 'wgs84' })
      console.log('[city] location', res.latitude, res.longitude)
      Taro.showToast({ title: '定位成功，接入地图逆地理后可自动识别城市', icon: 'none' })
    } catch {
      Taro.showToast({ title: '未获取定位权限，请手动选择城市', icon: 'none' })
    } finally {
      setLocating(false)
    }
  }

  const filtered = keyword
    ? [...RECOMMEND_CITIES, ...HOT_CITIES].filter(city => city.includes(keyword))
    : []

  return (
    <View className='city'>
      <View className='city__search'>
        <Text className='city__search-icon'>🔍</Text>
        <Input
          className='city__search-input'
          placeholder='搜索城市名称'
          value={keyword}
          onInput={e => setKeyword(e.detail.value)}
        />
      </View>

      {keyword ? (
        <View className='city__section'>
          <View className='city__section-title'>搜索结果</View>
          {filtered.length ? (
            filtered.map(item => (
              <View key={item} className='city__row' onClick={() => pick(item)}>
                <Text className='city__row-text'>{item}</Text>
                {item === current && <Text className='city__row-check'>✓</Text>}
              </View>
            ))
          ) : (
            <View className='city__empty'>未找到匹配的城市</View>
          )}
        </View>
      ) : (
        <View>
          {/* 当前定位 */}
          <View className='city__section'>
            <View className='city__section-title'>当前定位</View>
            <View className='city__grid'>
              <View className='city__chip city__chip--locate' onClick={locate}>
                📍 {locating ? '定位中…' : '重新定位'}
              </View>
              <View className='city__chip city__chip--active'>{current}</View>
            </View>
          </View>

          {/* 推荐城市 */}
          <View className='city__section'>
            <View className='city__section-title'>推荐城市</View>
            <View className='city__grid'>
              {RECOMMEND_CITIES.map(item => (
                <View
                  key={item}
                  className={`city__chip ${item === current ? 'city__chip--active' : ''}`}
                  onClick={() => pick(item)}
                >
                  {item}
                </View>
              ))}
            </View>
          </View>

          {/* 热门城市 */}
          <View className='city__section'>
            <View className='city__section-title'>热门城市</View>
            <View className='city__grid'>
              {HOT_CITIES.map(item => (
                <View
                  key={item}
                  className={`city__chip ${item === current ? 'city__chip--active' : ''}`}
                  onClick={() => pick(item)}
                >
                  {item}
                </View>
              ))}
            </View>
          </View>
        </View>
      )}
    </View>
  )
}
