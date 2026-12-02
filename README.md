# 微信小程序：酒店预订管理系统

# 🏨 现代化酒店管理系统

> 全栈实现：**Vue 3 前端 + Node/Express 服务端 + SQLite 数据库**
> 前端托管在 GitHub Pages，后端通过 HTTPS 隧道对外提供真实接口。

## 🔗 在线访问

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| **用户端（前台）** | https://mr-c-github.github.io/hotel/ | 房型浏览、在线预订、会员中心、积分商城 |
| **管理后台** | https://mr-c-github.github.io/hotel/#/admin | 数据看板、房间/订单/会员/优惠券/积分商品管理 |
| **后端 API** | https://contemporary-jeremy-recommendations-carriers.trycloudflare.com/api/health | 健康检查（返回数据库状态） |
| **源码仓库** | https://github.com/Mr-C-github/hotel | 本仓库 |

### 演示账号

| 角色 | 账号 | 密码 / 验证码 |
| --- | --- | --- |
| 管理后台 | `admin` | `admin123` |
| 会员（钻石） | `13800001111` | 任意 4 位数字（如 `8888`） |
| 会员（金卡） | `13800002222` | 任意 4 位数字 |
| 会员（银卡） | `13800003333` | 任意 4 位数字 |

> 会员登录采用「手机号 + 验证码」形式，演示环境不校验真实验证码；未注册手机号会自动创建会员。

## 🧱 系统架构

```
┌─────────────────────────┐         ┌──────────────────────────┐
│  GitHub Pages（静态）    │  HTTPS  │  Node + Express 服务端    │
│  Vue 3 + Vite + Router  │ ──────> │  真实 REST API + 鉴权      │
│  前台 / 管理后台          │  CORS   │  SQLite 持久化（WAL）      │
└─────────────────────────┘         └──────────────────────────┘
                                          ▲
                                          │ cloudflared 隧道（HTTPS）
                                          │
                                    本地/服务器 3000 端口
```

- **前端**：Vue 3 + Vue Router（hash 模式）+ Vite，无 UI 框架依赖，全部组件手写。
- **后端**：Express 4 + better-sqlite3，分层为 `api.js`（路由）/ `db.js`（数据访问）/ `auth.js`（签名与鉴权）。
- **鉴权**：HMAC-SHA256 签名 Token（`Authorization: Bearer <token>`），会员与管理员分角色；
  管理员密码使用 `scrypt` 加盐哈希存储，比对使用 `timingSafeEqual`。
- **降级策略**：前端启动时先探测 `/api/health`。后端不可用时自动切换为「本地演示模式」
  （数据存 localStorage），保证静态站点永不白屏；页脚会显示当前连接状态。

## 🎯 核心特性

### 业务功能
- **客房管理** - 房型配置、房间状态管理、价格策略、库存联动
- **预订系统** - 日期校验、优惠券抵扣、下单扣库存、取消回补库存
- **会员体系** - 手机号登录、等级自动升级（银卡 2000 / 金卡 5000 / 钻石 10000 积分）
- **优惠券系统** - 领取、去重、核销、库存与有效期管理
- **积分商城** - 积分兑换、库存与销量联动、兑换记录
- **系统管理** - 管理员鉴权、角色隔离、一键重置演示数据

### 技术特色
- **真实持久化** - SQLite 落盘，重启服务数据不丢
- **事务保证** - 下单/取消/退房等涉及库存与积分的操作使用数据库事务
- **接口自测** - `backend/scripts/smoke.mjs` 覆盖 31 项接口断言
- **响应式设计** - 适配 PC、平板与移动端
- **现代化 UI** - 金色 + 深灰 + 蓝的豪华酒店视觉语言

## 🛠️ 技术架构

### 前端
- **框架**：Vue 3（Composition API）+ Vue Router 4
- **构建**：Vite 6
- **状态**：`reactive` + `computed` 自建轻量 store，服务端/本地双模式
- **样式**：原生 CSS + CSS 变量设计令牌，无第三方 UI 库

### 后端
- **框架**：Express 4（ESM）
- **数据库**：SQLite（better-sqlite3，WAL 模式）
- **鉴权**：HMAC-SHA256 Token + scrypt 密码哈希
- **跨域**：cors 中间件（回显 Origin）

## 📁 项目结构

```
hotel/
├── frontend/                     # 前端（Vue 3 + Vite）
│   ├── public/
│   │   ├── config.json           # 运行时配置：apiBase 指向后端地址
│   │   └── img/                  # 房型与场景图片
│   └── src/
│       ├── api/client.js         # API 客户端（超时、错误、Token）
│       ├── store/
│       │   ├── index.js          # 状态 + 服务端/本地双模式调度
│       │   └── localBackend.js   # 后端不可用时的本地演示实现
│       ├── views/                # 首页/房型/详情/下单/会员/积分/登录
│       │   └── admin/            # 看板/房间/订单/会员/优惠券/商品
│       ├── router/
│       └── styles/
├── backend/                      # 后端（Express + SQLite）
│   ├── src/
│   │   ├── server.js             # 启动、CORS、静态托管、错误处理
│   │   ├── api.js                # 全部 REST 接口
│   │   ├── db.js                 # 建表、种子数据、行映射
│   │   ├── auth.js               # Token 签名/校验、密码哈希、中间件
│   │   ├── seed.js               # 数据初始化 CLI
│   │   └── data/seed.js          # 种子数据（12 房型 / 6 会员 / 7 订单）
│   └── scripts/smoke.mjs         # 接口冒烟测试
└── .github/workflows/deploy.yml  # 前端自动构建发布到 gh-pages
```

## 🚀 本地运行

### 1. 启动后端（含数据库初始化）

```bash
cd backend
npm install
npm start                 # http://localhost:3000
# 可选：重置为初始数据
npm run seed
```

首次启动会自动建表并写入种子数据（12 个房型、6 位会员、7 笔订单、6 张优惠券、6 件积分商品）。
数据库文件位于 `backend/data/hotel.db`。

### 2. 启动前端

```bash
cd frontend
npm install
npm run dev               # http://localhost:5173（/api 已代理到 3000）
```

### 3. 接口自测

```bash
cd backend
node scripts/smoke.mjs                  # 默认测 http://localhost:3000
node scripts/smoke.mjs https://你的后端地址
```

### 4. 生产构建（前后端同源）

```bash
cd frontend && npm run build
# 后端会自动托管 frontend/dist，访问 http://localhost:3000 即为完整应用
```

## 🔌 API 一览

| 方法 | 路径 | 权限 | 说明 |
| --- | --- | --- | --- |
| GET | `/api/health` | 公开 | 健康检查（含房间/订单数量） |
| POST | `/api/auth/code` | 公开 | 发送验证码（演示） |
| POST | `/api/auth/login` | 公开 | 会员登录 / 自动注册，返回 Token |
| POST | `/api/auth/admin` | 公开 | 管理员登录 |
| GET | `/api/bootstrap` | 可选 | 一次性拉取房型/优惠券/商品 + 当前身份数据 |
| GET | `/api/me` | 会员 | 当前会员信息与已领券 |
| PATCH | `/api/me` | 会员 | 修改昵称 |
| GET | `/api/rooms` | 公开 | 房型列表 |
| GET | `/api/rooms/:id` | 公开 | 房型详情 |
| POST/PATCH/DELETE | `/api/rooms`、`/api/rooms/:id` | 管理员 | 房型增改删 |
| GET | `/api/orders` | 会员/管理员 | 本人订单 / 全部订单 |
| POST | `/api/orders` | 会员 | 创建订单（校验房态、日期、优惠券，扣库存） |
| POST | `/api/orders/:id/cancel` | 会员/管理员 | 取消订单并回补库存 |
| POST | `/api/orders/:id/checkin` | 管理员 | 办理入住 |
| POST | `/api/orders/:id/checkout` | 管理员 | 办理退房并回补库存 |
| GET | `/api/coupons` | 公开 | 优惠券列表 |
| POST | `/api/coupons/:id/claim` | 会员 | 领取优惠券（去重、库存校验） |
| GET | `/api/my-coupons` | 会员 | 我的优惠券 |
| GET | `/api/products` | 公开 | 积分商品列表 |
| POST | `/api/products/:id/redeem` | 会员 | 积分兑换（扣积分、扣库存、记流水） |
| GET | `/api/redemptions` | 会员 | 兑换记录 |
| GET | `/api/members` | 管理员 | 会员列表 |
| PATCH | `/api/members/:id` | 管理员 | 修改会员 |
| GET | `/api/stats` | 管理员 | 看板统计（营收/入住率/趋势/占比） |
| POST | `/api/admin/reset` | 管理员 | 重置演示数据 |

## 🎨 设计理念

### 视觉设计
系统采用现代化的酒店行业设计语言，以金色为主色调，营造奢华专业的品牌形象：

- **色彩方案**：金色 `#D4AF37` + 深灰 `#1a1a1a` + 蓝色 `#2c5aa0`
- **设计风格**：现代简约 + 豪华质感
- **交互体验**：流畅动画 + 即时反馈
- **布局结构**：响应式网格 + 卡片式设计

## 🔒 安全特性

- **身份认证** - HMAC-SHA256 签名 Token，14 天有效期，服务端校验过期
- **权限控制** - 会员 / 管理员角色隔离，后台接口强制 `requireAdmin`
- **密码存储** - scrypt 加盐哈希，恒定时间比较防时序攻击
- **输入校验** - 手机号、日期、人数、库存、积分等全链路服务端校验
- **SQL 注入防护** - 全部使用参数化查询（prepared statement）
- **越权防护** - 订单操作校验归属，会员无法访问他人订单或后台接口

## 📈 性能优化

- **数据库优化** - WAL 模式、主键与手机号索引、事务包裹多表写入
- **前端优化** - 路由级代码分割、图片懒加载、gzip 后首屏约 53 KB JS
- **接口优化** - `bootstrap` 聚合接口，单次请求完成首屏数据加载

## 🚢 部署后端到 Render（常驻地址）

仓库已内置 Render Blueprint（`render.yaml`）与 `backend/Dockerfile`，无需手工配置：

1. 打开 [Render Dashboard](https://dashboard.render.com/) → **New** → **Blueprint**
2. 选择 GitHub 仓库 `Mr-C-github/hotel` → **Apply**
3. 等待构建完成，得到形如 `https://hotel-api-xxxx.onrender.com` 的地址
4. 把该地址写入 `frontend/public/config.json` 的 `apiBase`，提交后 GitHub Pages 会自动重新部署

也可以用命令行设置仓库变量，让定时任务帮你保持后端不休眠：

```bash
gh variable set HOTEL_API_URL --body "https://hotel-api-xxxx.onrender.com"
```

> 免费实例 15 分钟无请求会休眠（冷启动约 30-60 秒）。`.github/workflows/keepalive.yml`
> 每 10 分钟唤醒一次；前端也提供了「重试连接后端」按钮，服务醒来后点一下即可切换到真实接口。
> 免费实例的磁盘为临时盘，重新部署会回到初始种子数据；如需持久化，挂载 Disk 并设置
> `DATA_DIR=/var/data` 即可。

其他平台（Railway / Fly.io / 自有服务器）可直接用 Docker 部署：

```bash
docker build -t hotel-api ./backend
docker run -p 3000:3000 -v hotel-data:/app/data hotel-api
```

仓库根目录另提供 `docker-compose.yml`，一条命令起完整应用（后端 + 同源前端）：

```bash
docker compose up -d --build     # 访问 http://localhost:3000
```

## ⚠️ 关于后端地址

后端有两条部署路径：

| 方式 | 地址稳定性 | 说明 |
| --- | --- | --- |
| Render 常驻服务 | 稳定 | 见上一节，免费实例会休眠 |
| cloudflared 快速隧道 | 临时 | 本机运行时可用，进程停止后地址失效 |

### 多地址自动切换

`frontend/public/config.json` 支持配置多个候选后端，前端启动时按顺序探测并自动切到第一个可用地址：

```json
{
  "apiBases": [
    "https://hotel-api-xxxx.onrender.com",
    "https://xxx.trycloudflare.com"
  ],
  "apiBase": ""
}
```

- 探测顺序：`localStorage` 手动覆盖 → `apiBases` 数组 → `apiBase` → 构建期 `VITE_API_BASE` → 同源
- 全部不可达时自动降级为本地演示模式，页脚显示原因并提供「重试连接后端」按钮
- 该文件为运行时配置，改完只需重新部署静态站点，无需改动代码

隧道地址变化时，只需修改 `apiBase` 并重新部署；后端不可用时前端会自动降级，页面仍可完整操作。

### 隧道地址变了怎么办

仓库根目录提供了一键脚本，会自动重启后端与隧道、改写 `config.json`：

```powershell
.\start-local.ps1            # 启动后端 + 隧道，并更新 config.json
.\start-local.ps1 -Deploy    # 额外构建并推送，触发 Pages 重新部署
```

## 💻 项目预览

### 前端界面 微信小程序

![首页](hotel1.jpg)

![客房](hotel2.jpg)

![客房详情](hotel3.jpg)

![我的](hotel4.jpg)

![前端登录](hotel5.jpg)

![前端登录成功](hotel6.jpg)

![订单](hotel7.jpg)

### 后端界面 管理功能

![后台登录](WeChat-Mini-Program-Hotel-Reservation-Management-System.jpg)

![用户管理](hotel8.jpg)

![房间管理](hotel9.jpg)

![预订管理](hotel10.jpg)

![优惠券管理](hotel11.jpg)

![会员优惠券](hotel12.jpg)

![积分商品](hotel13.jpg)

![商品订单](hotel14.jpg)

## 📞 技术支持

如果你在使用过程中遇到问题或有改进建议，欢迎联系：

- wx: xmdoor

## 🙏 致谢

感谢以下开源项目为本系统提供的技术支持：

- [Vue.js](https://vuejs.org/) - 前端框架
- [Vite](https://vite.dev/) - 构建工具
- [Express](https://expressjs.com/) - 后端框架
- [SQLite](https://www.sqlite.org/) - 嵌入式数据库
- [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/) - 内网穿透
