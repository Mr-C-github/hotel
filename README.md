# 微信小程序：酒店预订管理系统

# 🏨 现代化酒店管理系统

> 全栈实现：**Vue 3 前端 + 双后端（Cloudflare Workers + D1 / Node + Express + SQLite）**
> 前端托管在 GitHub Pages，后端为 Cloudflare Workers + D1 常驻服务（免费、无需绑卡）。

## 🔗 在线访问

| 入口 | 地址 | 说明 |
| --- | --- | --- |
| **用户端（前台）** | https://mr-c-github.github.io/hotel/ | 房型浏览、在线预订、会员中心、积分商城 |
| **管理后台** | https://mr-c-github.github.io/hotel/#/admin | 数据看板、房间/订单/会员/优惠券/积分商品管理 |
| **后端 API（常驻）** | https://hotel-api.yunding-hotel.workers.dev/api/health | Cloudflare Workers + D1，健康检查 |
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
┌───────────────────────────┐   HTTPS   ┌──────────────────────────────┐
│  GitHub Pages（静态托管）   │ ────────> │  Cloudflare Workers（常驻）    │
│  Vue 3 + Vite + Router     │   CORS    │  真实 REST API + Token 鉴权    │
│  前台 / 管理后台            │           │  D1 数据库（SQLite 兼容）       │
└───────────────────────────┘           └──────────────────────────────┘
                                              ▲
                                              │ 兜底：cloudflared 隧道
                                              │ （本机 Node + Express + SQLite）
```

- **前端**：Vue 3 + Vue Router（hash 模式）+ Vite，无 UI 框架依赖，全部组件手写。
- **后端（主）**：Cloudflare Workers 单文件路由 + `db.js`（D1 数据访问）+ `auth.js`（HMAC/PBKDF2），
  代码位于 `worker/`，全局免费额度、无冷启动休眠。
- **后端（备）**：`backend/` 为 Node + Express + better-sqlite3 版本，功能与接口完全一致，
  可在任意服务器 / Docker 运行，作为隧道兜底或本地开发环境。
- **鉴权**：HMAC-SHA256 签名 Token（`Authorization: Bearer <token>`），会员与管理员分角色；
  管理员密码使用 `scrypt`（Node 版）/ `PBKDF2-SHA256`（Workers 版）加盐哈希存储。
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
- **真实持久化** - D1 / SQLite 落盘，重启与重新部署数据不丢
- **事务保证** - 下单/取消/退房等涉及库存与积分的操作使用数据库事务（D1 `batch` 原子执行）
- **接口自测** - `backend/scripts/smoke.mjs` 覆盖 31 项接口断言，两套后端共用同一套用例
- **多后端自动切换** - 前端按序探测候选地址，主后端不可用自动降级
- **响应式设计** - 适配 PC、平板与移动端
- **现代化 UI** - 金色 + 深灰 + 蓝的豪华酒店视觉语言

## 🛠️ 技术架构

### 前端
- **框架**：Vue 3（Composition API）+ Vue Router 4
- **构建**：Vite 6
- **状态**：`reactive` + `computed` 自建轻量 store，服务端/本地双模式
- **样式**：原生 CSS + CSS 变量设计令牌，无第三方 UI 库

### 后端（主：Cloudflare Workers + D1）
- **运行时**：Cloudflare Workers（免费额度，无冷启动休眠）
- **数据库**：D1（SQLite 兼容，免费 5GB 存储）
- **鉴权**：WebCrypto HMAC-SHA256 Token + PBKDF2-SHA256 密码哈希
- **跨域**：响应头回显 Origin，支持预检

### 后端（备：Node + Express + SQLite）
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
├── worker/                       # 后端（Cloudflare Workers + D1，主）
│   ├── src/
│   │   ├── index.js              # 入口：路由分发、CORS、错误处理
│   │   ├── api.js                # 全部 REST 接口
│   │   ├── db.js                 # 建表、种子数据、D1 访问、行映射
│   │   ├── auth.js               # Token 签名/校验、PBKDF2 密码哈希
│   │   └── seed.js               # 种子数据（12 房型 / 6 会员 / 7 订单）
│   ├── schema.sql                # D1 表结构（可选手动执行）
│   └── wrangler.toml             # Worker 与 D1 绑定配置
├── backend/                      # 后端（Express + SQLite，备/本地）
│   ├── src/
│   │   ├── server.js             # 启动、CORS、静态托管、错误处理
│   │   ├── api.js                # 全部 REST 接口
│   │   ├── db.js                 # 建表、种子数据、行映射
│   │   ├── auth.js               # Token 签名/校验、密码哈希、中间件
│   │   ├── seed.js               # 数据初始化 CLI
│   │   └── data/seed.js          # 种子数据（12 房型 / 6 会员 / 7 订单）
│   └── scripts/smoke.mjs         # 接口冒烟测试（两套后端共用）
└── .github/workflows/
    ├── deploy.yml                # 前端自动构建发布到 gh-pages
    └── deploy-worker.yml         # Worker 自动部署（需配置 API Token）
```

## 🚀 本地运行

### 1. 启动 Worker 后端（推荐，无需 Cloudflare 账号）

```bash
cd worker
npm install
npx wrangler dev            # http://localhost:8787，使用本地 D1 模拟
```

首次请求会自动建表并写入种子数据，数据落在 `.wrangler/state` 本地目录。

### 2. 启动 Node 后端（备选）

```bash
cd backend
npm install
npm start                   # http://localhost:3000
# 可选：重置为初始数据
npm run seed
```

数据库文件位于 `backend/data/hotel.db`。

### 3. 启动前端

```bash
cd frontend
npm install
npm run dev                 # http://localhost:5173（/api 已代理到 3000）
```

### 4. 接口自测

```bash
cd backend
node scripts/smoke.mjs                              # 默认测 http://localhost:3000
node scripts/smoke.mjs http://localhost:8787        # 测本地 Worker
node scripts/smoke.mjs https://hotel-api.yunding-hotel.workers.dev   # 测线上
```

### 5. 生产构建（前后端同源）

```bash
cd frontend && npm run build
# Node 后端会自动托管 frontend/dist，访问 http://localhost:3000 即为完整应用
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
- **权限控制** - 会员 / 管理员角色隔离，后台接口强制管理员校验
- **密码存储** - scrypt（Node）/ PBKDF2-SHA256（Workers）加盐哈希，恒定时间比较防时序攻击
- **输入校验** - 手机号、日期、人数、库存、积分等全链路服务端校验
- **SQL 注入防护** - 全部使用参数化查询（prepared statement）
- **越权防护** - 订单操作校验归属，会员无法访问他人订单或后台接口

## 📈 性能优化

- **数据库优化** - 主键与手机号索引、`batch` 原子事务包裹多表写入、WAL（Node 版）
- **前端优化** - 路由级代码分割、图片懒加载、gzip 后首屏约 53 KB JS
- **接口优化** - `bootstrap` 聚合接口，单次请求完成首屏数据加载

## 🚢 部署后端到 Cloudflare Workers + D1

完全免费、无需绑卡，地址永久且不休眠。仓库已内置 `worker/`，只需三步：

```bash
cd worker
npm install
npx wrangler login                       # 浏览器授权一次
npx wrangler d1 create hotel-db          # 创建 D1，把返回的 database_id 填进 wrangler.toml
npx wrangler secret put AUTH_SECRET      # 输入一个随机长字符串（Token 签名密钥）
npx wrangler deploy                      # 得到 https://hotel-api.<你的子域名>.workers.dev
```

首次访问任意接口时会自动建表并写入种子数据，无需手动迁移。

最后把地址写入 `frontend/public/config.json` 的 `apiBases` 首位，提交后 GitHub Pages 自动重新部署。

> 如需 CI 自动部署 Worker：在仓库添加 Secret `CLOUDFLARE_API_TOKEN` 与变量 `CLOUDFLARE_ACCOUNT_ID`，
> `.github/workflows/deploy-worker.yml` 会在 `worker/**` 变更时自动发布；未配置时该工作流自动跳过。

### 备选：Render / Docker 自托管

Render 需要绑卡验证（免费实例还有 15 分钟休眠），仓库保留了 `render.yaml` 与 `backend/Dockerfile`：

1. [Render Dashboard](https://dashboard.render.com/) → **New** → **Blueprint** → 选本仓库 → **Apply**
2. 或用 Docker 自行部署：

```bash
docker build -t hotel-api ./backend
docker run -p 3000:3000 -v hotel-data:/app/data hotel-api

# 或一条命令起完整应用（后端 + 同源前端）
docker compose up -d --build     # 访问 http://localhost:3000
```

## ⚠️ 关于后端地址

| 方式 | 地址稳定性 | 说明 |
| --- | --- | --- |
| Cloudflare Workers + D1 | 稳定 | 当前线上使用，免费无休眠 |
| cloudflared 快速隧道 | 临时 | 本机运行时可用，进程停止后地址失效 |
| Render 常驻服务 | 稳定 | 需绑卡，免费实例会休眠 |

> **中国大陆网络提示**：`workers.dev` 域名在部分网络环境下会被 DNS 污染，直连可能失败。
> 此时页面会自动切换到下一个候选地址（隧道）或降级为本地演示模式，不会白屏。
> 如需国内稳定访问，可给 Worker 绑定自有域名（Cloudflare 免费套餐支持 Custom Domain）。

### 多地址自动切换

`frontend/public/config.json` 支持配置多个候选后端，前端启动时按顺序探测并自动切到第一个可用地址：

```json
{
  "apiBases": [
    "https://hotel-api.yunding-hotel.workers.dev",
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
- [Cloudflare Workers](https://workers.cloudflare.com/) - 常驻后端运行时
- [Cloudflare D1](https://developers.cloudflare.com/d1/) - Serverless SQLite 数据库
- [Express](https://expressjs.com/) - 兜底后端框架
- [SQLite](https://www.sqlite.org/) - 嵌入式数据库
- [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-apps/) - 内网穿透
