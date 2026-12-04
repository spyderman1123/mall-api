# 部署到线上（Render + Neon，全免费）

原来的线上后端部署在 Railway，应用已被回收（访问 `/api/health` 返回 `{"code":404,"message":"Application not found"}`）。本文是一套不花钱、不需要信用卡的替代方案。

分工：

| 角色 | 平台 | 免费额度 |
| --- | --- | --- |
| API 服务 | Render Web Service | 750 小时/月，15 分钟无请求休眠 |
| PostgreSQL | Neon | 0.5 GB 存储，永久免费，不自动删库 |

---

## 一、数据库连接是怎么读的

`src/config/database.js` 支持两种写法，**`DATABASE_URL` 优先**：

```bash
# 托管环境：一个连接串
DATABASE_URL=postgresql://user:pass@ep-xxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
DB_SSL=on

# 本地开发：逐个变量（没有 DATABASE_URL 时才生效）
DB_HOST=localhost
DB_PORT=5432
DB_NAME=mall
DB_USER=postgres
DB_PASSWORD=postgres
DB_SSL=off
```

SSL 规则：`DB_SSL=on` 强制 TLS，`off` 关闭；不写时按 `NODE_ENV` 推断（production 默认开）。托管库一律要 `on`，本地库一律 `off`，否则会卡在 TLS 握手上直到超时。

两种写法都用 `npm run test:smoke` 验过，48 项断言全过。

---

## 二、第一步：建 Neon 数据库

1. 打开 https://neon.tech ，用 GitHub 账号登录。
2. Create project → 区域选 **Singapore**（离 Render 的新加坡节点近）。
3. 项目建好后在 Dashboard 的 **Connect** 里复制连接串，长得像：

   ```
   postgresql://neondb_owner:xxxxx@ep-cool-name-123456.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```

4. 这条连接串先存着，下一步和 Render 都要用。

## 三、第二步：在本地把表和数据灌进 Neon

Render 免费实例没有 shell，不能在上面执行初始化脚本，所以在本地连远程库跑一次：

```bash
cd mall-api
DATABASE_URL="<上一步复制的连接串>" DB_SSL=on npm run db:reset
```

Windows PowerShell 里这样写：

```powershell
$env:DATABASE_URL = "postgresql://...:...@ep-xxx.aws.neon.tech/neondb?sslmode=require"
$env:DB_SSL = "on"
npm run db:reset
```

看到下面这行就说明远端库已经有表和数据了：

```
种子数据写入完成: { categories: 8, products: 10, reviews: 4, users: 1 }
```

## 四、第三步：在 Render 建服务

1. 打开 https://render.com ，用 GitHub 账号登录，授权访问 `mall-api` 仓库。
2. **New → Blueprint**，选中 `spyderman1123/mall-api`。仓库根目录的 `render.yaml` 会被自动识别，里面已经声明好了：
   - 运行时 Node 20、计划 `free`、区域 `singapore`
   - 构建 `npm ci --omit=dev`，启动 `npm start`
   - 健康检查 `/api/health`
   - `NODE_ENV=production`、`JWT_SECRET` 自动生成随机值
3. 应用 Blueprint 时它会要求填 `DATABASE_URL`（`render.yaml` 里标了 `sync: false`，值不进仓库，也不进日志）。
4. 等构建完成，访问 `https://mall-api-xxxx.onrender.com/api/health`，返回：

   ```json
   {"status":"ok","message":"API服务运行中"}
   ```

5. 再验一个业务接口：`https://mall-api-xxxx.onrender.com/api/products?page=1&pageSize=3`，应返回 10 个商品中的 3 个。

## 五、第四步：前端指向新后端

前端 `src/api/index.js` 的取值顺序是 `VITE_API_BASE_URL` → 开发环境 `/api` 代理 → 生产环境兜底地址。二选一：

- **推荐**：在 Vercel 项目 Settings → Environment Variables 里加 `VITE_API_BASE_URL=https://mall-api-xxxx.onrender.com/api`，然后 Redeploy。
- **省事**：直接改 `src/api/index.js` 里生产环境的兜底地址并推送，Vercel 会自动重新构建。

## 六、验收清单

- [ ] `GET /api/health` 返回 `{"status":"ok"}`
- [ ] `GET /api/products` 返回 10 条商品
- [ ] 前端首页能看到商品卡片（说明跨域和 API 地址都对）
- [ ] 用 `demo` / `demo1234` 能登录
- [ ] 加购物车 → 下单 → 订单出现在「我的订单」

## 七、已知代价

- **冷启动**：免费实例 15 分钟无请求会休眠，下次访问要 30–60 秒才醒。作品集演示前先访问一次 `/api/health` 预热。
- **Neon 免费额度**：0.5 GB 存储，本项目数据不到 1 MB，够用很久。
- **`sync({ alter: true })` 建表**：迁移到托管库后同样没有迁移文件，改字段仍然靠 `alter`，数据量大了会锁表。真要长期维护，应该补 sequelize-cli 迁移。
- **建表用的账号是库的 owner**：Neon 默认账号权限很高。生产环境应该另建一个只有 CRUD 权限的应用账号。

## 八、回滚

如果新平台不满意，`railway.json`、`Dockerfile` 都还在仓库里，可以随时换回 Railway 或任意支持 Docker 的平台；数据库换回本地也很简单——把 `DATABASE_URL` 注释掉、`DB_SSL=off`，就退回逐个 `DB_*` 变量的本机连法。
