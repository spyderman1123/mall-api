# API 文档

- Base URL：`http://localhost:3000/api`
- 统一响应：`{ success: boolean, message?: string, data?: any }`
- 鉴权：需要登录的接口在请求头带 `Authorization: Bearer <token>`
- 金额：对外一律 `number`，不是字符串
- 时间：ISO 8601 字符串

---

## 健康检查

`GET /health`

```json
{ "status": "ok", "message": "API服务运行中" }
```

---

## 分类

### 获取分类树 `GET /categories`

只返回 `is_active = true` 的分类，按 `sort_order` 排序，层级由 `parentId` 组装。

```json
{
  "success": true,
  "data": [
    {
      "id": 1, "name": "手机数码", "parentId": null, "sortOrder": 1, "isActive": true,
      "children": [
        { "id": 5, "name": "智能手机", "parentId": 1, "children": [] }
      ]
    }
  ]
}
```

### 分类详情 `GET /categories/:id`

不存在返回 `404`。

---

## 商品

### 商品列表 `GET /products`

| 参数 | 默认 | 说明 |
| --- | --- | --- |
| page | 1 | 页码 |
| limit | 12 | 每页数量 |
| category | — | 分类 ID（只筛一级分类本身，不含子分类） |
| search | — | 名称模糊匹配（`ILIKE`，PG 专属） |
| price_min / price_max | — | 价格区间 |
| is_hot / is_new | — | 传 `true` 生效 |
| sort | default | `sales` / `price_asc` / `price_desc` / `rating` |

只返回 `is_on_sale = true` 的商品。

```json
{
  "success": true,
  "data": {
    "products": [
      {
        "id": 1, "name": "小米 14 Pro 16GB+512GB", "subtitle": "骁龙8Gen3 / 2K 屏幕 / 徕卡光学",
        "price": 4999, "originalPrice": 5499, "stock": 120, "soldCount": 0,
        "rating": 4.8, "categoryId": 5, "mainImage": "https://...", "images": ["https://..."],
        "isOnSale": true, "isHot": true, "isNew": true
      }
    ],
    "pagination": { "total": 10, "page": 1, "limit": 12, "totalPages": 1 }
  }
}
```

### 热门 / 新品 `GET /products/hot`、`GET /products/new`

各返回最多 8 条，`data` 直接是数组。

### 商品详情 `GET /products/:id`

```json
{
  "success": true,
  "data": {
    "id": 1, "name": "...", "price": 4999,
    "reviews": [{ "id": 1, "rating": 5, "content": "屏幕素质确实顶", "user": { "username": "demo" } }],
    "reviewCount": 2,
    "avgRating": 4.5
  }
}
```

副作用：每次请求 `viewCount + 1`。不存在返回 `404`。

---

## 用户

### 注册 `POST /users/register`

| 字段 | 校验 |
| --- | --- |
| username | ≥3 字符 |
| password | ≥6 字符 |
| email | 合法邮箱 |
| phone | 可选 |

成功 `201`，返回 `{ user, token }`，同时自动创建购物车。用户名或邮箱重复返回 `400`。

### 登录 `POST /users/login`

```json
{ "username": "demo", "password": "demo1234" }
```

成功返回 `{ user, token }`；密码错误 `401`；账号被禁用 `403`。`user` 中不含 `password`。

### 个人信息

- `GET /users/profile`：读取当前用户
- `PUT /users/profile`：更新 `real_name`、`phone`、`gender`、`birthday`、`avatar`

无 token 或 token 无效都是 `401`。

---

## 购物车

全部需要登录。

### 列表 `GET /cart`

```json
{
  "success": true,
  "data": {
    "items": [
      { "id": 1, "productId": 1, "quantity": 3, "product": { "name": "...", "price": 4999 }, "subtotal": 14997 }
    ],
    "totalPrice": 14997,
    "totalCount": 3
  }
}
```

### 加购 `POST /cart/add`

```json
{ "product_id": 1, "quantity": 2 }
```

同一商品重复加购会累加数量。库存不足返回 `400`，商品不存在返回 `404`。

### 改数量 `PUT /cart/update/:id`

```json
{ "quantity": 3 }
```

`quantity <= 0` 时删除该条目。

### 删除 / 清空

- `DELETE /cart/remove/:id`
- `DELETE /cart/clear`

---

## 收货地址

全部需要登录，且只能操作自己的地址。

### 列表 `GET /addresses`

按 `is_default` 降序、`created_at` 降序。

### 新增 `POST /addresses`

```json
{
  "name": "张三", "phone": "13800138000",
  "province": "安徽省", "city": "合肥市", "district": "蜀山区",
  "detail": "某某路 1 号 2 栋 303", "label": "家", "is_default": true
}
```

注意字段名用短名 `name` / `detail`，不是 `receiver_name` / `detail_address`。缺字段返回 `400`。`is_default: true` 会先把该用户其他地址取消默认。

### 详情 / 更新 / 删除

- `GET /addresses/:id`
- `PUT /addresses/:id`（字段同上）
- `DELETE /addresses/:id`
- `PUT /addresses/:id/default` 设为默认

---

## 订单

全部需要登录。

### 下单 `POST /orders/create`

```json
{ "address_id": 1, "buyer_message": "尽快发货" }
```

- `address_id` 可选；不带时订单不存收货信息
- 不传 `items` 时按购物车当前内容下单，并在成功后清空购物车
- 传 `items` 时按 `[{ "productId": 1, "quantity": 2 }]` 下单，购物车不动

事务内完成：校验库存 → 扣库存 + 加销量 → 写订单 → 写明细 → 清购物车。任一步失败整体回滚。

运费：金额 ≥99 免运费，否则 10 元。

成功 `201`：

```json
{
  "success": true,
  "message": "订单创建成功",
  "data": {
    "id": 1, "orderNo": "ORD1764839000123A1B2C3D4", "status": "pending",
    "totalAmount": 14997, "freight": 0,
    "receiverName": "张三", "phone": "13800138000",
    "province": "安徽省", "city": "合肥市", "district": "蜀山区",
    "detailAddress": "某某路 1 号 2 栋 303",
    "items": [{ "product_id": 1, "product_name": "小米 14 Pro", "price": 4999, "quantity": 3, "subtotal": 14997 }]
  }
}
```

错误：购物车为空 `400`，商品不存在 `404`，库存不足 `400`。

### 列表 `GET /orders?status=pending&page=1&limit=10`

`status` 可选，取值 `pending` / `paid` / `shipped` / `received` / `completed` / `cancelled`。

### 详情 `GET /orders/:id`

只能查自己的订单，别人的订单返回 `404`（不暴露存在性）。

### 支付 `PUT /orders/:id/pay`

```json
{ "payment_method": "wechat" }
```

仅 `pending` 状态可支付，成功后变 `paid` 并写入 `paymentNo`、`paidAt`。重复支付返回 `400`。这是**模拟支付**，没有真实渠道。

### 取消 `PUT /orders/:id/cancel`

仅 `pending` / `paid` 可取消。事务内回滚库存与销量，状态变 `cancelled`。

### 确认收货 `PUT /orders/:id/confirm`

仅 `shipped` 可确认，状态变 `received`。
