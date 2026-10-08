import { useState } from 'react'
import { Text, View } from '@tarojs/components'

import NavBar from '../../../../components/NavBar'
import { getSquadRecords, markRecordsRead } from '../../../../services/plazaFeed'
import './index.scss'

const FILTERS = [
  { key: 'all', label: '全部' },
  { key: 'applied', label: '申请' },
  { key: 'joined', label: '入队' },
  { key: 'exited', label: '退出' }
]

const RECORD_META: Record<string, { icon: string; label: string; color: string }> = {
  applied: { icon: '📋', label: '申请已提交', color: '#B45309' },
  joined: { icon: '✅', label: '已加入小队', color: '#15803D' },
  rejected: { icon: '❌', label: '申请被拒绝', color: '#DC2626' },
  exited: { icon: '🚪', label: '已退出小队', color: '#78716C' },
  cancelled: { icon: '↩️', label: '已取消申请', color: '#78716C' },
  invited: { icon: '📨', label: '收到入队邀请', color: '#1D4ED8' }
}

const RECORD_EXTRAS: Record<string, string> = {
  applied: '等队长确认后，会在这里更新进度',
  joined: '欢迎加入，快去打第一场球吧',
  rejected: '可以换个水平更匹配的小队试试',
  exited: '随时可以重新申请加入',
  cancelled: '申请已撤回，可以随时重新申请'
}

export default function SquadRecords() {
  const [records] = useState(() => getSquadRecords())
  const [filter, setFilter] = useState('all')

  // 标记已读
  markRecordsRead()

  const filtered = filter === 'all' ? records : records.filter(r => {
    if (filter === 'exited') return ['exited', 'rejected', 'cancelled'].includes(r.type)
    return r.type === filter
  })

  return (
    <View className='sr-page'>
      <NavBar title='小队动态' />
      <View className='sr-filters'>
        {FILTERS.map(item => (
          <View
            key={item.key}
            className={`sr-filter ${item.key === filter ? 'is-active' : ''}`}
            onClick={() => setFilter(item.key)}
          >
            {item.label}
          </View>
        ))}
      </View>

      <View className='sr-list'>
        {filtered.length === 0 ? (
          <View className='sr-empty'>
            <Text className='sr-empty-text'>还没有小队动态</Text>
          </View>
        ) : (
          filtered.map(record => {
            const meta = RECORD_META[record.type] || { icon: '📌', label: record.type, color: '#78716C' }
            return (
              <View key={record.id} className='sr-record'>
                <View className='sr-record-icon' style={{ background: `${meta.color}15` }}>
                  <Text>{meta.icon}</Text>
                </View>
                <View className='sr-record-body'>
                  <View className='sr-record-head'>
                    <Text className='sr-record-label' style={{ color: meta.color }}>{meta.label}</Text>
                    <Text className='sr-record-time'>{record.time}</Text>
                  </View>
                  <Text className='sr-record-squad'>
                    {record.squadName}
                    {record.squadCode ? ` · ${record.squadCode}` : ''}
                  </Text>
                  {RECORD_EXTRAS[record.type] && (
                    <Text className='sr-record-extra'>{RECORD_EXTRAS[record.type]}</Text>
                  )}
                  {!record.read && <View className='sr-record-badge' />}
                </View>
              </View>
            )
          })
        )}
      </View>
    </View>
  )
}