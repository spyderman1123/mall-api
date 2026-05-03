# 后端启动说明

## 1. 安装依赖

```bash
cd vue-project/server
npm install
```

## 2. 配置数据库

编辑 `.env` 文件，修改数据库连接信息：

```
DB_HOST=localhost
DB_PORT=5432
DB_NAME=pagila
DB_USER=postgres
DB_PASSWORD=your_password
```

## 3. 创建数据库表

在 PostgreSQL 中执行 `../sql/ecommerce_schema.sql` 创建表结构。

## 4. 启动后端服务

```bash
npm run dev
```

后端服务启动在 http://localhost:3000

## API 路由

| 方法 | 路径 | 说明 |
|------|------|------|
| POST | /api/users/register | 用户注册 |
| POST | /api/users/login | 用户登录 |
| GET | /api/users/profile | 获取用户信息 |
| PUT | /api/users/profile | 更新用户信息 |
| GET | /api/products | 获取商品列表 |
| GET | /api/products/hot | 获取热门商品 |
| GET | /api/products/new | 获取新品 |
| GET | /api/products/:id | 获取商品详情 |
| GET | /api/categories | 获取分类列表 |
| GET | /api/cart | 获取购物车 |
| POST | /api/cart/add | 添加到购物车 |
| PUT | /api/cart/update/:id | 更新购物车商品数量 |
| DELETE | /api/cart/remove/:id | 删除购物车商品 |
| DELETE | /api/cart/clear | 清空购物车 |
| GET | /api/orders | 获取订单列表 |
| GET | /api/orders/:id | 获取订单详情 |
| POST | /api/orders/create | 创建订单 |
| PUT | /api/orders/:id/pay | 支付订单 |
| PUT | /api/orders/:id/cancel | 取消订单 |
| PUT | /api/orders/:id/confirm | 确认收货 |
| GET | /api/addresses | 获取地址列表 |
| POST | /api/addresses | 添加地址 |
| PUT | /api/addresses/:id | 更新地址 |
| DELETE | /api/addresses/:id | 删除地址 |

## 5. 启动前端

```bash
cd ../vue-project
npm install
npm run dev
```

前端访问 http://localhost:5173