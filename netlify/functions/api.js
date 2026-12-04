// Netlify Functions 入口：把 Express app 包成 serverless 函数。
// 平台会把所有请求重写到 /.netlify/functions/api/*，这里先剥掉前缀，
// 再交回 Express，路由表（/api/health、/api/products ...）原样不变。
const serverless = require('serverless-http');
const app = require('../../src/app');

const handler = serverless(app);

const PREFIX = '/.netlify/functions/api';

exports.handler = async (event, context) => {
  const originalPath = event.path || '/';

  if (originalPath.startsWith(PREFIX)) {
    const stripped = originalPath.slice(PREFIX.length) || '/';
    event.path = stripped;
    // 部分运行时会读取 rawUrl / requestContext，保持与 path 一致
    if (event.rawUrl) {
      event.rawUrl = event.rawUrl.replace(PREFIX, '');
    }
    if (event.requestContext && event.requestContext.path) {
      event.requestContext.path = stripped;
    }
  }

  // 不等待事件循环清空，避免连接池把函数挂住
  context.callbackWaitsForEmptyEventLoop = false;
  return handler(event, context);
};
