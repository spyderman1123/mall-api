# 小兔鲜电商项目 - 后端 API

## 📌 项目简介
这是「小兔鲜电商平台」的后端服务，基于 Node.js + Express + MySQL 开发，为前端项目提供 RESTful API 接口，实现了用户、商品、购物车、订单等核心模块的数据增删改查与业务逻辑处理。

## 🛠️ 技术栈
- 运行环境：Node.js
- 服务框架：Express
- 数据库：MySQL
- ORM：Sequelize
- 环境配置：dotenv
- 跨域处理：CORS

## 🚀 项目启动
```bash
# 1. 进入后端项目目录
cd vue-project/server

# 2. 安装项目依赖
npm install

# 3. 配置数据库
# 复制 .env.example 文件，重命名为 .env，修改数据库连接信息
# DB_HOST=localhost
# DB_USER=你的数据库用户名
# DB_PASS=你的数据库密码
# DB_NAME=你的数据库名

# 4. 启动服务
node app.js
