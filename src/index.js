const app = require('./app');
const { testConnection, sequelize } = require('./config/database');

const PORT = process.env.PORT || 3000;

const server = app.listen(PORT, async () => {
  console.log(`API服务已启动: http://localhost:${PORT}`);
  console.log(`健康检查: http://localhost:${PORT}/api/health`);
  await testConnection();
});

// 优雅退出：先停止接收新请求，再关闭数据库连接池
const shutdown = async (signal) => {
  console.log(`\n收到 ${signal}，正在关闭服务...`);
  server.close(async () => {
    await sequelize.close().catch(() => {});
    process.exit(0);
  });
  setTimeout(() => process.exit(1), 5000).unref();
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
