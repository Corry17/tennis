# 网球圈 · Tennis

面向业余网球爱好者的「训练成长 + 社区 + 约球」应用。一套 Taro 前端面向微信小程序、支付宝小程序和 H5，配套 NestJS API 服务。

> **当前状态：开发中的原型 / MVP，不是已上线产品。** 默认启用本地 MOCK，许多功能仅在当前设备保存数据。仓库中的测试和编译结果不能代替真机、数据库、第三方服务或多人协作验收。

## 仓库概况

| 项目 | 说明 |
| --- | --- |
| 前端 | Taro 3.6.35、React 18、TypeScript、SCSS、Webpack 5 |
| 后端 | NestJS 10、Prisma 5、PostgreSQL |
| 媒体与分析 | 阿里云 OSS 接口、Gemini 动作分析、ffmpeg 截帧、Good-Tennis 比赛分析适配 |
| 导航 | 广场、成长、首页、我的、约球五个主入口 |
| 广场专题 | 网球、足球、篮球、羽毛球、乒乓球；当前主要完善网球体验 |
| 视觉方向 | 墨绿与暖灰、统一线性图标、移动优先；UI 仍在调整与验收中 |
| 验证方式 | Node.js 测试、前后端 TypeScript 检查、三端构建 |

前后端为两个独立 npm 包，各自维护 `package.json` 和 `package-lock.json`，不是 npm workspace。

## 功能与真实边界

| 模块 | 已有代码能力 | 当前限制 / 待完成 |
| --- | --- | --- |
| 首页 | 本周训练日历、下一场约球、待办提示、继续学习、常用工具入口 | 依赖当前设备已有记录；不使用演示邀约冒充个人日程 |
| 广场 | 头条全文、论坛发帖/评论、圈子、小队、赛事页面、搜索、入队路由 | 部分内容、成员与审核仍为模拟；圈子互动、资讯评论持久化及真实审核需完善 |
| 小队 | 独立队内主页、活动、挑战、约球、接龙、战绩与管理入口 | 当前以本地状态和示例内容为主；申请与成员状态分开，部分审批为定时模拟 |
| 成长记录 | 打卡日历、训练统计、周报 UI 与后端接口 | 真实 AI 周报需要数据库及 Gemini 配置 |
| 学习集合 | 预置/自建集合、隐藏/置顶/重命名、视频引用、链接收藏、笔记、倍速及播放进度 | 收藏与笔记仅本机；临时视频地址可能失效；云同步、配额与逐帧截图待完善 |
| 素材与球技分析 | 文件夹/媒体管理、动作/比赛分析流程、任务轮询与报告页 | OSS、ffmpeg、模型与第三方服务需自行配置并联调 |
| 约球 | 运动/城市/日期筛选、发布、申请、确认/拒绝、满员限制、撤回、取消、留言 | 本机演示，不会通知真实球友；不是云端实时群聊；信用与互评未完成 |
| 球场 | 示例场馆搜索、收藏、地图搜索/选点导航、约球草稿预填 | 深圳示例信息未核实，不能用作真实报价；POI、运营审核与评价待接入 |
| 提醒 | 每日/指定星期/每 N 天规则、暂停/恢复、前台到期与下次打开补提醒 | **不提供关闭应用后的后台推送**，订阅消息与后端调度尚未接入 |
| 我的 | 资料、评分申请、帖子、个人比赛录入/编辑/删除、复盘与胜率 | 自评/手动战绩不是官方评级；协议、隐私与生产级账号治理待完善 |

### 数据模式

实际开关在 [`src/config/index.ts`](src/config/index.ts)：

```ts
export const USE_MOCK = true
```

- 本地预览无需数据库或 API Key；MOCK 内容与演示账号不能作为生产数据。
- 已有 API 的服务支持切换后端，但**不是所有新模块都具备远程实现**。仅将 `USE_MOCK` 改为 `false` 不代表完成云端接入。
- 学习集合、提醒、个人比赛等当前为本机存储；清除数据或更换设备可能丢失内容。
- 后端默认接口前缀为 `/api`；前端 `BASE_URL` 中的生产域名是占位地址，部署前必须修改。

## 目录结构

```text
.
├── src/
│   ├── pages/            # 主页面与子页面：index.tsx / index.scss / index.config.ts
│   ├── components/       # 导航、图标、弹窗、范围说明等通用组件
│   ├── services/         # 业务逻辑、聚合与本地数据
│   ├── api/              # HTTP API 映射
│   ├── utils/            # 请求、登录守卫、存储、导航
│   ├── constants/        # 专题与资料选项
│   ├── styles/           # 共享业务样式
│   └── types/            # 领域类型
├── server/
│   ├── src/              # NestJS 模块、DTO、鉴权与响应处理
│   ├── prisma/           # PostgreSQL 数据模型
│   └── .env.example      # 不含实际凭据的配置示例
├── config/               # Taro 各端构建配置
├── tests/                # 业务回归与页面链接测试
├── docs/                 # 产品需求、UI 方案与待办
└── 设计文档/广场/          # 头条、论坛、圈子、小队、赛事设计文档
```

## 本地运行

建议使用 Node.js 20+ 和 npm，并保留两个 lockfile。具体依赖版本以 lockfile 为准。

### 1. 仅运行前端预览

```bash
git clone https://github.com/Corry17/tennis.git
cd tennis
npm ci
npm run dev:h5
```

以 CLI 打印的本地地址为准（开发时通常为 `http://localhost:10086`）。保持 `USE_MOCK = true` 即可查看本地功能。

### 2. 小程序开发与构建

```bash
npm run dev:weapp       # 微信开发模式
npm run dev:alipay      # 支付宝开发模式
npm run build:weapp
npm run build:alipay
npm run build:h5
```

构建输出分别为 `dist/weapp/`、`dist/alipay/`、`dist/h5/`。微信开发者工具配置见 `project.config.json`，支付宝配置见 `mini.project.json`。微信 AppID 当前是 `touristappid`；真机权限、合法域名和发布资质需自行配置。

### 3. 安装后端依赖并联调

```bash
npm --prefix server ci
cp server/.env.example server/.env
# 编辑 server/.env，填写本机数据库和所需服务配置
npm --prefix server run prisma:generate
```

启动 PostgreSQL 并确认连接配置后，进入后端目录初始化开发数据库：

```bash
cd server
npm run prisma:migrate -- --name init
npm run dev
```

`prisma:migrate` 会修改配置指向的数据库，请只针对自己的开发数据库执行。仓库提供 Prisma schema，不包含数据库内容或已部署环境。后端使用说明见 [`server/README.md`](server/README.md)。

### 4. 配置外部能力

| 能力 | 必需配置 / 依赖 |
| --- | --- |
| 数据库与认证 | `DATABASE_URL`、强随机 `JWT_SECRET` |
| 微信登录 | `WEAPP_APPID`、`WEAPP_SECRET` |
| 支付宝登录 | 平台配置及尚待完成的 SDK 接入 |
| 媒体上传 | OSS 区域、Bucket、访问凭据与必要的 CDN/域名设置 |
| 动作分析 | `GEMINI_API_KEY`、支持相应输入/输出的模型 |
| 视频截帧 | `ffmpeg` 或 `FFMPEG_PATH` |
| 比赛分析 | `GOOD_TENNIS_PATH`、`PYTHON_PATH`、引擎依赖和模型权重 |

不得将示例 JWT 密钥或开发登录降级用于生产。真实用户数据、多用户权限、UGC 内容安全、后台通知和生产部署均需进一步验收。

## 测试与验证

测试会加载部分真实后端业务类，因此除根目录依赖外，也需要 `server` 依赖和生成的 Prisma Client；不需要启动数据库即可运行本地回归测试。

```bash
npm test
npm run typecheck
npm --prefix server run typecheck
npm run build
npm run build:h5
npm --prefix server run build
```

首次提交前已在当前开发环境执行以下验证：

| 检查 | 结果 |
| --- | --- |
| `npm test` | 41 项测试通过 |
| 前端 / 后端 `typecheck` | 均通过 |
| 微信 / 支付宝构建 | 均通过 |
| H5 构建 | 通过，存在 Webpack 包体积警告 |
| 后端 `build` | 通过 |

测试覆盖缓存兼容、收藏操作、提醒排期、约球状态/权限/名额、个人战绩、首页数据聚合及导航链接。测试使用小程序运行时/数据库边界替身，不代表实际地图、视频播放、云端消息或 AI 服务已经联调通过。

UI 本轮处于结构调整阶段。此前内嵌浏览器的隐藏 `0×0` 视口阻止了完整视觉验收，尚无本轮真机/截图通过结论。构建告警和未完成事项会保留在 TODO，不以编译成功替代产品验收。

## 设计与需求文档

- [完整需求文档](docs/网球小程序需求文档.md)
- [待办与实际完成边界](docs/TODO.md)
- [UI 产品方案](docs/产品方案-UI.md)（当前为空的历史文件，待重新整理；本次未自动恢复旧方案）
- [广场模块设计文档](设计文档/广场/)
- [后端接口与集成说明](server/README.md)

设计文档包含不同迭代时期的目标，可能与最新代码存在差异；运行行为以当前代码和测试为准，完成状态以 TODO 中明确标注的边界为准。

## 下一步

- 完成本轮移动端/宽屏视觉验收，验证 SVG 图标、表单和原生地图/视频能力。
- 接入新增模块的云同步与用户隔离，完成多人约球、群聊、审核与内容安全。
- 接入真实球场数据、订阅推送、授权资讯来源；完成隐私和协议内容。
- 验证 PostgreSQL/OSS/Gemini/Good-Tennis 实际工作流，完善任务队列和部署方案。
- 优化 H5 包体积、补充端到端测试；目前未配置自动发布流水线。

## 提交范围与安全说明

本仓库提交应用源码、构建配置、依赖锁文件、测试和 Markdown 文档。以下本机内容被忽略，**未删除，只是不上传**：

- `.env`、私钥、个人 npm 配置、数据库与上传文件。
- `node_modules/`、`dist/`、缓存、Python 虚拟环境、模型权重和训练视频。
- 本机 `.agents/`、`.qoder/`、`.claude/` 与复制的技能资产。
- 原始视觉参考、调试截图、个人 PDF 附件；分析提示词实现仍在代码中。

仓库初始设置为私有，暂未指定开源许可证。第三方框架、模型与引擎仍遵循各自的许可证；公开仓库或上线前需复核素材版权、内容资质和隐私合规。
