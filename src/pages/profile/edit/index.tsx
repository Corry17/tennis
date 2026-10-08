import { useState } from 'react'
import Taro, { useRouter } from '@tarojs/taro'
import {
  Button,
  Image,
  Input,
  Picker,
  Radio,
  RadioGroup,
  Text,
  Textarea,
  View
} from '@tarojs/components'

import {
  BACKHAND_OPTIONS,
  BIRTH_YEAR_OPTIONS,
  CITY_OPTIONS,
  GENDER_OPTIONS,
  HAND_OPTIONS,
  INTRO_MAX_LENGTH,
  NTRP_OPTIONS,
  YEARS_OPTIONS
} from '../../../constants/profile'
import { getPlatformUserInfo, saveProfile } from '../../../services/auth'
import { EMPTY_PROFILE, UserProfile } from '../../../types/user'
import { goTab } from '../../../utils/nav'
import { getCompleteness } from '../../../utils/profile'
import { getProfile } from '../../../utils/storage'
import './index.scss'

const PLATFORM = process.env.TARO_ENV
const IS_ALIPAY = PLATFORM === 'alipay'
const IS_WEAPP = PLATFORM === 'weapp'

const TAB_PAGES = [
  '/pages/plaza/index',
  '/pages/growth/index',
  '/pages/index/index',
  '/pages/mine/index',
  '/pages/meetup/index'
]

export default function ProfileEdit() {
  const router = useRouter()
  const redirect = decodeURIComponent(router.params.redirect || '')
  const [profile, setProfileState] = useState<UserProfile>(() => {
    const saved = getProfile()
    // 旧缓存可能缺字段，归一化后再用，避免渲染时报错
    return saved ? { ...EMPTY_PROFILE, ...saved, region: saved.region || [] } : EMPTY_PROFILE
  })
  const [saving, setSaving] = useState(false)

  const update = (patch: Partial<UserProfile>) =>
    setProfileState(prev => ({ ...prev, ...patch }))

  /** 地区选择结果归一化：只接受字符串数组 */
  const updateRegion = (value: unknown) => {
    const region = Array.isArray(value) ? value.map(String).filter(Boolean) : []
    update({ region })
  }

  const { percent, missing } = getCompleteness(profile)

  /** 从相册选择头像（H5 与兜底路径） */
  const chooseAvatar = async () => {
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] })
      update({ avatar: res.tempFilePaths[0] })
    } catch {
      /* 用户取消选择 */
    }
  }

  /** 一键使用平台头像昵称：支付宝走 getOpenUserInfo，其它端回退到相册选图 */
  const usePlatformInfo = async () => {
    const info = await getPlatformUserInfo()
    if (info.nickname || info.avatar) {
      update({
        nickname: info.nickname || profile.nickname,
        avatar: info.avatar || profile.avatar
      })
      Taro.showToast({ title: '已获取平台头像昵称', icon: 'none' })
      return
    }
    chooseAvatar()
  }

  // 地区选择双端适配：支付宝用 my.regionPicker
  const chooseRegionAlipay = () => {
    // @ts-ignore 支付宝端全局 API
    my.regionPicker({
      success: (res: { data: string[] }) => updateRegion(res.data)
    })
  }

  const validate = (): string => {
    if (!profile.nickname.trim()) return '请填写昵称'
    if (!profile.gender) return '请选择性别'
    if (!profile.years) return '请选择球龄'
    if (!profile.hand) return '请选择持拍手'
    if (!(profile.region || []).length) return '请选择常驻地区'
    if (!profile.ntrp) return '请选择自评水平'
    return ''
  }

  const handleSubmit = async () => {
    const message = validate()
    if (message) {
      Taro.showToast({ title: message, icon: 'none' })
      return
    }
    setSaving(true)
    try {
      await saveProfile(profile)
      Taro.showToast({ title: '保存成功', icon: 'success' })
      setTimeout(() => {
        // 从某页引导登录过来的，保存后回到那个页
        if (redirect) {
          const path = redirect.split('?')[0]
          if (TAB_PAGES.includes(path)) {
            goTab(redirect)
          } else {
            Taro.redirectTo({ url: redirect })
          }
          return
        }
        goTab('/pages/mine/index')
      }, 600)
    } catch (err) {
      console.error('[profile] save failed', err)
      Taro.showToast({ title: '保存失败，请重试', icon: 'none' })
    } finally {
      setSaving(false)
    }
  }

  const regionText = (profile.region || []).join(' ')

  return (
    <View className='profile-edit'>
      {/* 资料完善度 */}
      <View className='completeness'>
        <View className='completeness__head'>
          <Text className='completeness__title'>资料完善度</Text>
          <Text className='completeness__percent'>{percent}%</Text>
        </View>
        <View className='completeness__bar'>
          <View className='completeness__bar-inner' style={{ width: `${percent}%` }} />
        </View>
        <Text className='completeness__tip'>
          {missing.length
            ? `待补充：${missing.join('、')}`
            : '资料已完整，可申请评分并参与约球'}
        </Text>
      </View>

      {/* 头像 */}
      <View className='form-card'>
        <View className='form-item form-item--avatar'>
          <Text className='form-item__label'>头像</Text>
          {IS_WEAPP ? (
            // 微信端已不允许静默获取头像，必须用 chooseAvatar 按钮
            <Button
              className='form-item__avatar-btn'
              openType='chooseAvatar'
              onChooseAvatar={e => update({ avatar: e.detail.avatarUrl })}
            >
              {profile.avatar ? (
                <Image className='form-item__avatar' src={profile.avatar} mode='aspectFill' />
              ) : (
                <View className='form-item__avatar form-item__avatar--empty'>🎾</View>
              )}
            </Button>
          ) : (
            <View onClick={chooseAvatar}>
              {profile.avatar ? (
                <Image className='form-item__avatar' src={profile.avatar} mode='aspectFill' />
              ) : (
                <View className='form-item__avatar form-item__avatar--empty'>🎾</View>
              )}
            </View>
          )}
        </View>

        {/* 一键获取平台头像昵称（支付宝端可一次拿到两项） */}
        {IS_ALIPAY && (
          <View className='form-item' onClick={usePlatformInfo}>
            <Text className='form-item__label'>快速填写</Text>
            <Text className='form-item__action'>使用支付宝头像昵称 ›</Text>
          </View>
        )}

        {/* 昵称 */}
        <View className='form-item'>
          <Text className='form-item__label'>昵称<Text className='required'>*</Text></Text>
          <Input
            className='form-item__input'
            // 微信端 type=nickname 可唤起微信昵称快捷填写
            type={IS_WEAPP ? 'nickname' : 'text'}
            placeholder='请输入昵称'
            maxlength={20}
            value={profile.nickname}
            onInput={e => update({ nickname: e.detail.value })}
          />
        </View>

        {/* 性别 */}
        <View className='form-item'>
          <Text className='form-item__label'>性别<Text className='required'>*</Text></Text>
          <RadioGroup
            className='form-item__radios'
            name='gender'
            onChange={e => update({ gender: e.detail.value as UserProfile['gender'] })}
          >
            {GENDER_OPTIONS.map(item => (
              <Radio
                key={item}
                value={item}
                checked={profile.gender === item}
                color='#2E7D32'
                className='form-item__radio'
              >
                {item}
              </Radio>
            ))}
          </RadioGroup>
        </View>

        {/* 出生年份 */}
        <Picker
          mode='selector'
          range={BIRTH_YEAR_OPTIONS}
          onChange={e => update({ birthYear: BIRTH_YEAR_OPTIONS[Number(e.detail.value)] })}
        >
          <View className='form-item form-item--arrow'>
            <Text className='form-item__label'>出生年份</Text>
            <Text className={`form-item__value ${profile.birthYear ? '' : 'placeholder'}`}>
              {profile.birthYear || '请选择（可选）'}
            </Text>
          </View>
        </Picker>
      </View>

      <View className='form-card'>
        {/* 球龄 */}
        <Picker
          mode='selector'
          range={YEARS_OPTIONS}
          onChange={e => update({ years: YEARS_OPTIONS[Number(e.detail.value)] })}
        >
          <View className='form-item form-item--arrow'>
            <Text className='form-item__label'>球龄<Text className='required'>*</Text></Text>
            <Text className={`form-item__value ${profile.years ? '' : 'placeholder'}`}>
              {profile.years || '请选择'}
            </Text>
          </View>
        </Picker>

        {/* 持拍手 */}
        <View className='form-item'>
          <Text className='form-item__label'>持拍手<Text className='required'>*</Text></Text>
          <RadioGroup
            className='form-item__radios'
            name='hand'
            onChange={e => update({ hand: e.detail.value })}
          >
            {HAND_OPTIONS.map(item => (
              <Radio
                key={item}
                value={item}
                checked={profile.hand === item}
                color='#2E7D32'
                className='form-item__radio'
              >
                {item}
              </Radio>
            ))}
          </RadioGroup>
        </View>

        {/* 反手类型 */}
        <View className='form-item'>
          <Text className='form-item__label'>反手类型</Text>
          <RadioGroup
            className='form-item__radios'
            name='backhand'
            onChange={e => update({ backhand: e.detail.value })}
          >
            {BACKHAND_OPTIONS.map(item => (
              <Radio
                key={item}
                value={item}
                checked={profile.backhand === item}
                color='#2E7D32'
                className='form-item__radio'
              >
                {item}
              </Radio>
            ))}
          </RadioGroup>
        </View>

        {/* 自评水平 NTRP */}
        <Picker
          mode='selector'
          range={NTRP_OPTIONS}
          onChange={e => update({ ntrp: NTRP_OPTIONS[Number(e.detail.value)] })}
        >
          <View className='form-item form-item--arrow'>
            <Text className='form-item__label'>自评水平<Text className='required'>*</Text></Text>
            <Text className={`form-item__value ${profile.ntrp ? '' : 'placeholder'}`}>
              {profile.ntrp ? `NTRP ${profile.ntrp}` : '请选择 NTRP 等级'}
            </Text>
          </View>
        </Picker>
      </View>

      <View className='form-card'>
        {/* 常驻地区：三端适配 */}
        {IS_ALIPAY ? (
          <View className='form-item form-item--arrow' onClick={chooseRegionAlipay}>
            <Text className='form-item__label'>常驻地区<Text className='required'>*</Text></Text>
            <Text className={`form-item__value ${regionText ? '' : 'placeholder'}`}>
              {regionText || '请选择省市区'}
            </Text>
          </View>
        ) : IS_WEAPP ? (
          <Picker mode='region' onChange={e => updateRegion(e.detail.value)}>
            <View className='form-item form-item--arrow'>
              <Text className='form-item__label'>常驻地区<Text className='required'>*</Text></Text>
              <Text className={`form-item__value ${regionText ? '' : 'placeholder'}`}>
                {regionText || '请选择省市区'}
              </Text>
            </View>
          </Picker>
        ) : (
          // H5 Picker 不支持 region 模式，降级为城市 selector
          <Picker
            mode='selector'
            range={CITY_OPTIONS}
            onChange={e => updateRegion([CITY_OPTIONS[Number(e.detail.value)]])}
          >
            <View className='form-item form-item--arrow'>
              <Text className='form-item__label'>常驻地区<Text className='required'>*</Text></Text>
              <Text className={`form-item__value ${regionText ? '' : 'placeholder'}`}>
                {regionText || '请选择城市'}
              </Text>
            </View>
          </Picker>
        )}

        {/* 个人简介 */}
        <View className='form-item form-item--textarea'>
          <Text className='form-item__label'>个人简介</Text>
          <Textarea
            className='form-item__textarea'
            placeholder={`介绍一下自己吧（${INTRO_MAX_LENGTH} 字以内）`}
            maxlength={INTRO_MAX_LENGTH}
            value={profile.intro}
            onInput={e => update({ intro: e.detail.value })}
          />
          <Text className='form-item__counter'>
            {profile.intro.length}/{INTRO_MAX_LENGTH}
          </Text>
        </View>
      </View>

      <View className='profile-edit__footer'>
        <Button className='btn-primary' loading={saving} onClick={handleSubmit}>
          保存
        </Button>
        <View className='profile-edit__tip'>
          完善资料后可申请评分认证、参与同城约球
        </View>
      </View>
    </View>
  )
}
