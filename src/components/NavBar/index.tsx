import Taro from '@tarojs/taro'
import { Button, Text, View } from '@tarojs/components'
import AppIcon from '../AppIcon'
import './index.scss'

interface Props {
  title: string
  /** 是否显示返回按钮，默认 true */
  showBack?: boolean
}

/** H5 自定义导航栏（小程序端不渲染，由原生导航栏替代） */
export default function NavBar({ title, showBack = true }: Props) {
  if (process.env.TARO_ENV !== 'h5') return null

  return (
    <View className='navbar'>
      <View className='navbar__side'>{showBack && <Button className='navbar__back' aria-label='返回上一页' onClick={() => Taro.navigateBack()}><AppIcon name='back' tone='ink' /></Button>}</View>
      <Text className='navbar__title'>{title}</Text>
      <View className='navbar__side' />
    </View>
  )
}