// 本地模拟 Netlify Function 的调用，用来验证 serverless 包装是否正常。
// 用法：node scripts/test-netlify.js
const { handler } = require('../netlify/functions/api');

const makeEvent = (method, apiPath, query = null, body = null) => ({
  httpMethod: method,
  path: `/.netlify/functions/api${apiPath}`,
  rawUrl: `https://example.netlify.app/.netlify/functions/api${apiPath}`,
  headers: { 'content-type': 'application/json' },
  queryStringParameters: query,
  multiValueQueryStringParameters: null,
  body,
  isBase64Encoded: false,
  requestContext: { path: `/.netlify/functions/api${apiPath}`, httpMethod: method }
});

const context = { callbackWaitsForEmptyEventLoop: true };

(async () => {
  const cases = [
    ['GET', '/api/health'],
    ['GET', '/api/products', { page: '1', pageSize: '3' }],
    ['GET', '/api/categories'],
    ['GET', '/api/nope']
  ];

  let failed = 0;
  for (const [method, apiPath, query] of cases) {
    const res = await handler(makeEvent(method, apiPath, query || null), context);
    const body = (res.body || '').slice(0, 120).replace(/\s+/g, ' ');
    console.log(`${method} ${apiPath} -> ${res.statusCode}  ${body}`);
    const expected = apiPath === '/api/nope' ? 404 : 200;
    if (res.statusCode !== expected) {
      failed += 1;
      console.error(`  期望 ${expected}，实际 ${res.statusCode}`);
    }
  }

  console.log(failed === 0 ? 'Netlify 包装验证通过' : `有 ${failed} 个用例不符合预期`);
  process.exit(failed === 0 ? 0 : 1);
})();
