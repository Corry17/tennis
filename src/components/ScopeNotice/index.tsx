import { useState } from 'react'
import { Button, Text, View } from '@tarojs/components'
import AppIcon from '../AppIcon'
import './index.scss'

/** 简述始终可见，细节按需展开，避免状态说明淹没主要内容。 */
export default function ScopeNotice({ summary, detail }: { summary: string; detail: string }) {
  const [expanded, setExpanded] = useState(false)
  return <View className='scope-notice'>
    <Button className='scope-notice__toggle' aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><AppIcon name='info' tone='muted' size='sm' /><Text className='scope-notice__summary'>{summary}</Text><AppIcon name={expanded ? 'close' : 'down'} tone='muted' size='sm' /></Button>
    {expanded && <Text className='scope-notice__detail'>{detail}</Text>}
  </View>
}
