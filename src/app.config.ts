export default defineAppConfig({
  // 首个页面即启动页：每次进入定位到广场
  pages: [
    'pages/plaza/index',
    'pages/growth/index',
    'pages/index/index',
    'pages/mine/index',
    'pages/meetup/index',
    'pages/city/index',
    'pages/video/index',
    'pages/court/index',
    'pages/reminder/index',
    'pages/plaza/detail/index',
    'pages/plaza/post/index',
    'pages/plaza/headline/index',
    'pages/plaza/circle/index',
    'pages/plaza/circle/home/index',
    'pages/plaza/squad/index',
    'pages/plaza/squad/home/index',
    'pages/plaza/event/index',
    'pages/plaza/squad/records/index',
    'pages/login/index',
    'pages/profile/edit/index',
    'pages/rating/apply/index',
    'pages/mine/posts/index',
    'pages/mine/matches/index',
    'pages/mine/settings/index',
    // 素材库
    'pages/library/index',
    'pages/library/folder/index',
    'pages/library/upload/index',
    'pages/library/media/index',
    // 球技分析
    'pages/analysis/index',
    'pages/analysis/picker/index',
    'pages/analysis/frames/index',
    'pages/analysis/report/index'
  ],
  window: {
    backgroundTextStyle: 'light',
    navigationBarBackgroundColor: '#F6F5F2',
    navigationBarTitleText: '网球圈',
    navigationBarTextStyle: 'black',
    backgroundColor: '#F6F5F2'
  }
  // 说明：不使用原生 tabBar，中间「首页」为圆形凸起按钮，
  // 由 src/components/TabBar 自定义实现，各 tab 页自行挂载。
})
