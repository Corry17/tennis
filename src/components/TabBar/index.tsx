import { Button, Text, View } from '@tarojs/components'
import AppIcon, { IconName } from '../AppIcon'

import { goTab } from '../../utils/nav'
import './index.scss'

/** Tab 顺序：广场 · 成长 · 首页(圆圈居中) · 我的 · 约球 */
const TABS: { key: string; text: string; icon: IconName; url: string; center?: boolean }[] = [
  { key: 'plaza', text: '广场', icon: 'plaza', url: '/pages/plaza/index' },
  { key: 'growth', text: '成长', icon: 'growth', url: '/pages/growth/index' },
  { key: 'home', text: '首页', icon: 'ball', url: '/pages/index/index', center: true },
  { key: 'mine', text: '我的', icon: 'user', url: '/pages/mine/index' },
  { key: 'meetup', text: '约球', icon: 'team', url: '/pages/meetup/index' }
]

interface TabBarProps {
  /** 当前激活的 tab key */
  current: string
}

export default function TabBar({ current }: TabBarProps) {
  const handleTap = (tab: (typeof TABS)[number]) => {
    if (tab.key !== current) goTab(tab.url)
  }

  return (
    <View className='tabbar'>
      {TABS.map(tab => (
        <Button key={tab.key} className={`tabbar__item ${tab.center ? 'tabbar__item--center' : ''} ${current === tab.key ? 'tabbar__item--active' : ''}`} aria-label={`${tab.text}${current === tab.key ? '，当前页面' : ''}`} onClick={() => handleTap(tab)}>
          <View className={tab.center ? 'tabbar__circle' : 'tabbar__icon'}><AppIcon name={tab.icon} tone={tab.center ? 'white' : current === tab.key ? 'primary' : 'muted'} /></View>
          <Text className='tabbar__text'>{tab.text}</Text>
        </Button>
      ))}
    </View>
  )
}
