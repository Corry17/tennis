import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import { Text, View } from '@tarojs/components'

import '../detail.scss'
import PromptModal from '../../../components/PromptModal'
import { SPORTS } from '../../../constants/plaza'
import {
  addSquadAdmin,
  applySquad,
  getSquadById,
  getSquadInviteCode,
  toggleSquadVisibility
} from '../../../services/plazaFeed'
import type { Squad } from '../../../services/plazaFeed'
import { getCity, getSportKey } from '../../../utils/storage'
import './index.scss'

export default function SquadDetail() {
  const router = useRouter()
  const id = router.params.id || ''
  const sport = SPORTS.find(item => item.key === getSportKey()) || SPORTS[0]

  const [squad, setSquad] = useState<Squad | undefined>(() =>
    getSquadById(sport.key, sport.name, getCity(), id)
  )
  const [adminPromptVisible, setAdminPromptVisible] = useState(false)

  if (!squad) {
    return (
      <View className='detail-missing'>
        <Text>小队不存在</Text>
        <View className='detail-missing__back' onClick={() => Taro.navigateBack()}>
          返回
        </View>
      </View>
    )
  }

  const handleApply = () => {
    const applied = applySquad(squad.id, squad.name, squad.code)
    setSquad({ ...squad, applied })
    Taro.showToast({
      title: applied ? '申请已提交，等队长确认' : '已取消申请',
      icon: 'none'
    })
  }

  /** 切换公开/私密（仅我的小队） */
  const handleToggleVisibility = () => {
    const visibility = toggleSquadVisibility(squad.id)
    if (!visibility) {
      Taro.showToast({ title: '只有队长可以修改可见性', icon: 'none' })
      return
    }
    setSquad({ ...squad, visibility })
    Taro.showToast({
      title: visibility === 'private' ? '已设为私密小队' : '已设为公开小队',
      icon: 'none'
    })
  }

  /** 复制邀请码分享 */
  const handleShare = () => {
    const code = getSquadInviteCode(squad.id)
    if (!code) {
      Taro.showToast({ title: '只有队长可以分享', icon: 'none' })
      return
    }
    Taro.setClipboardData({
      data: `【${squad.name}】邀请你加入（${sport.name}）\n小队编号：${squad.code}\n邀请码：${code}\n快来网球圈一起打球！`,
      success: () => Taro.showToast({ title: '邀请信息已复制', icon: 'success' })
    })
  }

  /** 添加管理员（仅我的小队） */
  const submitAdmin = async (nickname: string) => {
    if (!nickname) {
      Taro.showToast({ title: '请输入球友昵称', icon: 'none' })
      return
    }
    const ok = addSquadAdmin(squad.id, nickname)
    if (!ok) {
      Taro.showToast({ title: '添加失败：昵称为空或已是管理员', icon: 'none' })
      return
    }
    setAdminPromptVisible(false)
    setSquad({ ...squad, admins: [...squad.admins, nickname] })
    Taro.showToast({ title: `已将 ${nickname} 设为管理员`, icon: 'success' })
  }

  return (
    <View className='detail-page'>
      {/* 小队头卡 */}
      <View className='sd__hero'>
        <View className='sd__icon'>{squad.emoji}</View>
        <Text className='sd__name'>{squad.name}</Text>
        <Text className='sd__meta'>
          {squad.code} · {squad.district} · {squad.members} 名队员
        </Text>
        <View className='sd__tags'>
          <Text className='sd__tag'>
            {squad.visibility === 'private' ? '🔒 私密' : '🌐 公开'}
          </Text>
          <Text className='sd__tag'>水平：{squad.level}</Text>
          {squad.recruiting && <Text className='sd__tag sd__tag--hot'>招募中</Text>}
          {squad.mine && <Text className='sd__tag sd__tag--mine'>我创建的</Text>}
        </View>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>小队介绍</Text>
        <Text className='sd__detail'>{squad.detail}</Text>
        <Text className='sd__founder'>创建者：{squad.founder}</Text>
      </View>

      {/* 管理员 */}
      <View className='dcard'>
        <View className='sd__title-row'>
          <Text className='dcard__title'>管理员</Text>
          {squad.mine && (
            <Text
              className='sd__add-admin'
              onClick={() => setAdminPromptVisible(true)}
            >
              ＋ 添加
            </Text>
          )}
        </View>
        <View className='sd__admins'>
          {squad.admins.map(admin => (
            <View key={admin} className='sd__admin'>
              <View className='sd__admin-avatar'>{admin.slice(0, 1)}</View>
              <Text className='sd__admin-name'>{admin}</Text>
              {admin === squad.founder && (
                <Text className='sd__admin-tag'>队长</Text>
              )}
            </View>
          ))}
        </View>
      </View>

      <View className='dcard'>
        <Text className='dcard__title'>最近活动</Text>
        <View className='sd__activity'>
          <Text className='sd__activity-text'>🏸 每周二、四 19:00-21:00 固定训练</Text>
        </View>
        <View className='sd__activity'>
          <Text className='sd__activity-text'>🏆 每月一次队内积分赛</Text>
        </View>
        <View className='sd__activity'>
          <Text className='sd__activity-text'>🎉 不定期组织聚餐与观赛</Text>
        </View>
      </View>

      {/* 队长操作 */}
      {squad.mine && (
        <View className='dcard'>
          <Text className='dcard__title'>小队设置</Text>
          <View className='sd__setting' onClick={handleToggleVisibility}>
            <View>
              <Text className='sd__setting-title'>
                小队可见性：{squad.visibility === 'private' ? '私密' : '公开'}
              </Text>
              <Text className='sd__setting-desc'>
                {squad.visibility === 'private'
                  ? '私密小队不出现在广场列表，仅凭邀请码加入'
                  : '公开小队在广场展示，球友可搜索并申请加入'}
              </Text>
            </View>
            <Text className='sd__setting-arrow'>›</Text>
          </View>
          <View className='sd__setting' onClick={handleShare}>
            <View>
              <Text className='sd__setting-title'>分享小队</Text>
              <Text className='sd__setting-desc'>
                复制邀请信息：编号 {squad.code} · 邀请码 {squad.inviteCode}
              </Text>
            </View>
            <Text className='sd__setting-arrow'>›</Text>
          </View>
        </View>
      )}

      {squad.mine ? (
        <View className='main-btn is-off'>这是我创建的小队</View>
      ) : squad.member ? (
        <View
          className='main-btn'
          onClick={() =>
            Taro.navigateTo({ url: `/pages/plaza/squad/home/index?id=${squad.id}` })
          }
        >
          进入队内主页 ›
        </View>
      ) : squad.applied ? (
        <View className='main-btn is-off'>
          申请已提交 · 等待队长确认
        </View>
      ) : (
        <View className='main-btn' onClick={handleApply}>
          申请加入小队
        </View>
      )}

      <PromptModal
        visible={adminPromptVisible}
        title='添加管理员'
        placeholder='输入球友昵称'
        onCancel={() => setAdminPromptVisible(false)}
        onConfirm={submitAdmin}
      />
    </View>
  )
}
