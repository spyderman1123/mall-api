# 小兔鲜电商 - 后端 API

Node.js + Express + Sequelize + PostgreSQL 实现的电商后端。覆盖**用户、商品、分类、购物车、收货地址、订单**六个模块，包含 JWT 鉴权、库存扣减、订单状态流转。

接口路径与前端 [mall-frontend](https://github.com/spyderman1123/mall-frontend) 的 `src/api/index.js` 一一对应，可直接联调。

## 技术栈

| 层 | 选型 |
| --- | --- |
| 运行时 | Node.js 18+ |
| Web 框架 | Express 4 |
| ORM | Sequelize 6 |
| 数据库 | **PostgreSQL 14+**（不是 MySQL，README 旧版写错过） |
| 鉴权 | jsonwebtoken + bcryptjs |
| 参数校验 | express-validator |

## 快速开始

```bash
# 1. 安装依赖
npm install

# 2. 建一个空库（PostgreSQL 已启动的前提下）
createdb -U postgres mall

# 3. 配置环境变量
cp .env.example .env
#    至少改这三项：DB_PASSWORD / DB_NAME / JWT_SECRET

# 4. 建表 + 灌入演示数据（10 个商品、8 个分类、4 条评价）
npm run db:init

# 5. 启动
npm start
# → http://localhost:3000/api/health
```

演示账号：`demo` / `demo1234`

跑一遍验证：

```bash
npm run test:smoke
# 结果: 48 通过, 0 失败
```

## npm scripts

| 命令 | 作用 |
| --- | --- |
| `npm start` | 启动服务 |
| `npm run dev` | nodemon 热重载 |
| `npm run db:init` | 建表（`sync({ alter: true })`），空表时灌种子数据 |
| `npm run db:reset` | 删表重建 + 重新灌种子 |
| `npm run test:smoke` | 冒烟测试，覆盖 48 项核心断言 |

## 目录结构

```
src/
├── app.js                 # 组装 express（不监听端口，便于测试）
├── index.js               # 启动入口 + 优雅退出
├── config/database.js     # Sequelize 连接配置
├── models/                # 10 个模型 + 关联关系（models/index.js）
└── routes/
    ├── products.js        # 列表/筛选/排序/搜索、热门、新品、详情
    ├── categories.js      # 树形分类
    ├── users.js           # 注册、登录、个人信息
    ├── cart.js            # 购物车增删改查
    ├── addresses.js       # 收货地址
    └── orders.js          # 下单、支付、取消、确认收货
scripts/
├── db-init.js             # 建表 + 种子数据
└── smoke-test.js          # 冒烟测试
```

## 接口

所有接口以 `/api` 为前缀，统一返回 `{ success, message?, data }`。需要登录的接口带 `Authorization: Bearer <token>`。

| 模块 | 方法 | 路径 | 说明 |
| --- | --- | --- | --- |
| 健康 | GET | `/health` | 服务存活检查 |
| 分类 | GET | `/categories` | 树形分类（含 children） |
| 分类 | GET | `/categories/:id` | 分类详情 |
| 商品 | GET | `/products` | 分页 + 分类/搜索/价格区间/热门/新品/排序 |
| 商品 | GET | `/products/hot` | 热门商品（最多 8 条） |
| 商品 | GET | `/products/new` | 新品（最多 8 条） |
| 商品 | GET | `/products/:id` | 详情 + 评价 + 平均分，浏览数自增 |
| 用户 | POST | `/users/register` | 注册（自动创建购物车） |
| 用户 | POST | `/users/login` | 登录，返回 JWT |
| 用户 | GET / PUT | `/users/profile` | 读取 / 更新个人信息 |
| 购物车 | GET | `/cart` | 购物车明细与总价 |
| 购物车 | POST | `/cart/add` | 加购（同商品自动累加数量） |
| 购物车 | PUT | `/cart/update/:id` | 改数量（≤0 视为删除） |
| 购物车 | DELETE | `/cart/remove/:id` | 删除单项 |
| 购物车 | DELETE | `/cart/clear` | 清空 |
| 地址 | GET / POST | `/addresses` | 列表 / 新增 |
| 地址 | GET / PUT / DELETE | `/addresses/:id` | 详情 / 更新 / 删除 |
| 地址 | PUT | `/addresses/:id/default` | 设为默认 |
| 订单 | POST | `/orders/create` | 下单（事务扣库存、清购物车、写地址快照） |
| 订单 | GET | `/orders` | 订单列表（按状态筛选、分页） |
| 订单 | GET | `/orders/:id` | 订单详情（只能看自己的） |
| 订单 | PUT | `/orders/:id/pay` | 支付（模拟） |
| 订单 | PUT | `/orders/:id/cancel` | 取消（回滚库存） |
| 订单 | PUT | `/orders/:id/confirm` | 确认收货 |

参数与响应示例见 [docs/API.md](docs/API.md)。

## 数据模型

```
User 1─n Address
User 1─1 Cart 1─n CartItem n─1 Product n─1 Category
User 1─n Order 1─n OrderItem n─1 Product
User 1─n Review，Product 1─n Review
User 1─n Favorite，Product 1─n Favorite
```

金额统一用 `DECIMAL(10,2)`，对外输出时转成 `number`（`parseFloat`），避免前端拿到字符串做加法出错。

## 本次修复记录（2026-12-04）

原来这套代码跑不起来，也不支持下单。改了什么：

1. **订单永远创建不出来**。`order_no` 由 `beforeCreate` 钩子生成，但 Sequelize 是「先校验后执行 beforeCreate」，非空校验先一步把订单打回。改为 `beforeValidate`。
2. **下单没有事务**。原来扣库存、写订单、写明细、清购物车各跑各的，中途失败就会出现「库存扣了但没订单」。现在整段包在一个事务里，失败全回滚。
3. **下单接口不返回明细**。`POST /orders/create` 只返回主表，前端还得再请求一次详情；现在与 `/orders/:id` 保持一致。
4. **新用户查购物车会 500**。刚建的 cart 没有 `items`，`cart.items.reduce` 直接崩在 `undefined`。
5. **未知路径返回 500**。缺 404 兜底，所有不存在的接口都被错误处理器吞成服务器内部错误。
6. **拆出 `app.js`**。原来 `index.js` 既建 app 又 listen，没法在测试里复用；现在分离，并补了 SIGINT/SIGTERM 优雅退出。
7. **README 与实际不符**。原文写 MySQL、`cd vue-project/server`、`node app.js`，实际是 PostgreSQL、仓库根目录、`npm start`。
8. **docker-compose 路径错误**。build context 指向不存在的 `./server`，前端 service 也依赖不存在的 `../` 目录。

## 已知限制

写清楚比藏着好，这些是刻意没做的：

- **用 `sync({ alter: true })` 建表，没有迁移文件**。生产环境必须换成 sequelize-cli / umzug，`alter` 在数据量大时会锁表。
- **防超卖只到「行锁 + 事务」这一层**。没有 Redis 预扣、没有队列串行化，高并发下 `stock < quantity` 的判断仍可能被绕过。
- **支付是假的**。`payment_no` 直接拼时间戳，没有对接任何支付渠道。
- **运费规则写死**：满 99 包邮，否则 10 元。
- **鉴权中间件复制了三份**（cart / orders / addresses），该抽成 `middlewares/auth.js`。
- **没有限流、结构化日志、单元测试**。`test:smoke` 是端到端冒烟，不是单测。
