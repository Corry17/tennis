# 网球小程序后端服务

NestJS + PostgreSQL（Prisma）+ 阿里云 OSS。为微信、支付宝双端小程序提供统一的 HTTP API。

> 此文主要描述已有服务端模块及集成目标。前端仍默认启用 MOCK，学习集合、提醒、个人比赛与约球等新增业务并未全部接入云端。切换 `USE_MOCK` 不等于完成所有远程能力，最新仓库状态与限制见[根目录 README](../README.md)及[待办清单](../docs/TODO.md)。

## 数据存在哪里

| 数据类型 | 存储位置 | 说明 |
| --- | --- | --- |
| 结构化数据 | **PostgreSQL** | 用户、资料、帖子、评论、点赞、评分申请、比赛记录、热点。表结构见 `prisma/schema.prisma` |
| 视频 / 图片 | **阿里云 OSS + CDN** | 数据库里只存 URL，文件本体在 OSS。客户端凭后端签发的 policy **直传 OSS**，不经过业务服务器 |
| 会话 | **JWT（无状态）** | 服务端不存 session；如需强制踢下线，可在 `auth.controller.ts` 的 logout 里接 Redis 黑名单 |
| 客户端本地缓存 | 小程序 Storage | 只保留 token、城市/运动偏好、热点列表缓存（TTL 24h）。**不再作为数据的唯一存放点** |

对比接后端之前：所有数据都在用户手机的 Storage 里，换设备/清缓存即丢失、用户之间互不可见、视频存的是会失效的临时路径。

## 快速开始

```bash
cd server
npm install
npx prisma generate          # 生成 Prisma Client（安装脚本被拦截时需手动执行）

cp .env.example .env         # 填写 DATABASE_URL、JWT_SECRET、OSS 等
npx prisma migrate dev       # 建表（需要 PostgreSQL 已启动）

npm run dev                  # http://localhost:3000/api
```

未启动 PostgreSQL 时服务仍可启动（只会打印一条连接失败告警），涉及数据库的接口会返回 500，
便于前端在没有本地数据库的情况下先联调鉴权与参数校验。

## 统一响应格式

与客户端 `src/utils/request.ts` 约定一致：

```json
{ "code": 0, "message": "ok", "data": {} }
```

- `code: 0` 表示成功，客户端自动解包 `data`
- `code: 401` 表示 token 失效，客户端会清会话并跳转登录页
- 其余非 0 值为业务/参数错误，客户端 toast `message`

## 接口清单

| 方法 | 路径 | 鉴权 | 说明 |
| --- | --- | --- | --- |
| POST | `/api/auth/login` | 否 | `{platform, code}` 换 openid，签发 JWT |
| POST | `/api/auth/logout` | 否 | JWT 无状态，占位 |
| GET | `/api/user/profile` | 是 | 个人资料 |
| PUT | `/api/user/profile` | 是 | 保存资料（首次自动创建） |
| GET | `/api/user/stats` | 是 | 发帖数 / 获赞数 / 收到评论数 |
| GET | `/api/user/posts` | 是 | 我发布的帖子 |
| DELETE | `/api/user/account` | 是 | 账号注销并删除个人数据 |
| GET | `/api/plaza/posts` | 可选 | 按 `sport`+`city` 分页；登录后额外返回 `liked`/`mine` |
| GET | `/api/plaza/posts/:id` | 可选 | 帖子详情 |
| POST | `/api/plaza/posts` | 是 | 发帖（图片传 OSS 地址） |
| DELETE | `/api/plaza/posts/:id` | 是 | 删除自己的帖子（软删除） |
| POST | `/api/plaza/posts/:id/like` | 是 | 切换点赞，返回最新计数 |
| POST | `/api/plaza/posts/:id/comments` | 是 | 发表评论，返回完整帖子 |
| GET | `/api/rating/application` | 是 | 最近一次评分申请（含评审结果） |
| POST | `/api/rating/applications` | 是 | 提交评分申请（30 天限一次） |
| GET | `/api/upload/oss-policy` | 是 | 签发 OSS 直传签名 |
| GET | `/api/headlines` | 否 | 热点列表，按热度倒序 |
| GET | `/api/media/folders` | 是 | 媒体文件夹列表（首次自动创建「网球高手」） |
| POST/PUT/DELETE | `/api/media/folders[/:id]` | 是 | 新建 / 重命名 / 删除文件夹 |
| GET | `/api/media/items` | 是 | 媒体列表，可按 `folderId` 筛选 |
| POST | `/api/media/items` | 是 | 登记已直传 OSS 的媒体（不传 folderId 则入默认文件夹） |
| PUT | `/api/media/items/:id/folder` | 是 | 移动到其它文件夹 |
| DELETE | `/api/media/items/:id` | 是 | 删除媒体 |
| POST | `/api/analysis/action` | 是 | Gemini 动作分析（照片或视频截帧），异步 |
| POST | `/api/analysis/match` | 是 | Good-Tennis 比赛分析，异步 |
| GET | `/api/analysis/tasks[/:id]` | 是 | 分析任务列表 / 详情（客户端轮询） |

## 成长记录：AI 分析两条路径

| 路径 | 输入 | 输出 | 依赖 |
| --- | --- | --- | --- |
| **动作分析**（Gemini） | 上传的照片，或从视频指定秒数截的帧 | 标注教学图（红标错误/绿标正确）+ 三阶段文字点评 | `GEMINI_API_KEY`；视频截帧需 `ffmpeg` |
| **比赛分析**（Good-Tennis） | 整段比赛视频 | 标注视频、热力图/散点图、跑动距离、弹跳点 | `GOOD_TENNIS_PATH` + Python 依赖 + 模型权重 |

提示词完整保留在 `src/analysis/prompts.ts`，来源为项目根目录《网球动作分析.pdf》，
包括红/绿标注规则、「正确示范重影」与 3:4 比例、温度 0.3 等约束，**修改措词会直接影响标注质量**。

### 为何截帧在服务端

小程序没有「把 video 当前画面绘到 canvas」的能力（H5 可以，微信/支付宝小程序不行）。
因此前端只上报播放进度秒数，服务端用 ffmpeg 从 OSS 上的视频直接抽帧（`-ss` 前置，不必整段下载）。

### 部署 Good-Tennis

```bash
git clone https://github.com/yo-WASSUP/Good-Tennis.git
cd Good-Tennis
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
# 从 Releases 下载权重到 weights/（tennis-ball.pt、yolo26s.pt 等）
# https://github.com/yo-WASSUP/Good-Tennis/releases/latest
```

然后在 `.env` 里指向它：`GOOD_TENNIS_PATH=/path/to/Good-Tennis`。

集成细节（均已对着它的源码校准，不是按 README 推测）：

- 用 `--output-dir` 显式指定输出目录，不靠解析 stdout 猜路径
- 强制 `--display false`（服务端无显示器，否则 OpenCV 窗口会阻塞）
- 产出物：`metadata.json`、`detections.jsonl`、`bounce_events.json`、
  `detect_<name>.mp4`、`position_visualizations/heatmaps/match_heatmap.png`
- ⚠️ **回合数与跑动距离并未写入任何输出文件**（只画在视频叠加层上）。
  所以跑动距离由我们自己从 `detections.jsonl` 的逐帧球场坐标累加，并过滤单帧位移 > 1m 的检测跳变

## 客户端如何切换到真实接口

客户端默认走本地 mock，改一个开关即可切到后端：

```ts
// src/config/index.ts
export const USE_MOCK = false
export const BASE_URL = 'http://localhost:3000/api'
```

页面代码无需改动 —— `src/services/*` 内部按开关分流到 mock 或 `src/api/*`。

真机调试时注意：小程序要求请求域名为 **HTTPS 且已在后台配置**，本地联调需在开发者工具里
勾选「不校验合法域名」。

## 待接入事项

| 项 | 位置 | 说明 |
| --- | --- | --- |
| 微信 code 换 openid | `auth/auth.service.ts` | 已写好 `jscode2session` 调用；未配 `WEAPP_APPID/SECRET` 时退化为开发用假 openid |
| 支付宝 code 换 user_id | `auth/auth.service.ts` | 需引入 `alipay-sdk` 调 `alipay.system.oauth.token`，当前抛 501 |
| 热点抓取 | `headline/headline.service.ts` | 定时任务（每 10 分钟）与热度算法、过期清理已就绪，**抓取源未接入**：抓取源与版权方案待定，见需求文档 2.2.5 |
| Gemini API Key | `.env` | 未配置时动作分析返回 503 并在报告页给出明确提示 |
| ffmpeg | 系统 | 视频截帧必需；未安装时任务失败并提示“服务端未安装 ffmpeg” |
| Good-Tennis 环境 | `.env` `GOOD_TENNIS_PATH` | 未部署时比赛分析任务标为 failed 并给出原因 |
| 分析任务队列 | `analysis/analysis.service.ts` | 当前是进程内异步（fire-and-forget），生产环境应换 Redis/BullMQ 队列，否则重启会丢任务 |
| 内容安全审核 | 发帖 / 评论 / 上传 | UGC 需过微信 `msgSecCheck` 与支付宝内容风控 |
