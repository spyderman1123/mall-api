/**
 * 冒烟测试：不依赖任何测试框架，直接启动 app 跑一遍核心链路。
 *
 *   npm run test:smoke
 *
 * 覆盖：健康检查 → 分类树 → 商品列表/筛选/搜索/详情 → 注册登录 →
 *       加购/改数量/删除 → 下单/支付/取消（含库存回滚）→ 鉴权失败
 * 前置：数据库已启动且执行过 npm run db:init
 */

const app = require('../src/app');
const { sequelize, Product, Order } = require('../src/models');

let passed = 0;
const failures = [];

function check(name, condition, detail = '') {
  if (condition) {
    passed += 1;
    console.log(`  PASS  ${name}`);
  } else {
    failures.push(name);
    console.log(`  FAIL  ${name}${detail ? `  → ${detail}` : ''}`);
  }
}

async function main() {
  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  const base = `http://127.0.0.1:${server.address().port}`;

  const api = async (method, path, { body, token } = {}) => {
    const headers = {};
    if (body) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(base + path, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined
    });
    let json = null;
    try {
      json = await res.json();
    } catch {
      json = null;
    }
    return { status: res.status, body: json };
  };

  try {
    console.log('\n[1] 基础可用性');
    const health = await api('GET', '/api/health');
    check('GET /api/health 返回 200', health.status === 200, `实际 ${health.status}`);

    const notFound = await api('GET', '/api/no-such-endpoint');
    check('未知路径返回 404 而不是 500', notFound.status === 404, `实际 ${notFound.status}`);

    console.log('\n[2] 分类');
    const cats = await api('GET', '/api/categories');
    check('分类列表 200', cats.status === 200, `实际 ${cats.status}`);
    const tree = cats.body?.data || [];
    check('分类是树形结构（有根节点）', tree.length > 0);
    check('根节点带 children 字段', tree.every((c) => Array.isArray(c.children)));
    const hasChild = tree.some((c) => c.children.length > 0);
    check('至少有一个二级分类', hasChild);

    console.log('\n[3] 商品');
    const list = await api('GET', '/api/products?page=1&limit=3');
    const listData = list.body?.data;
    check('商品列表 200', list.status === 200, `实际 ${list.status}`);
    check('limit=3 生效', listData?.products?.length === 3, `实际 ${listData?.products?.length}`);
    check('分页字段完整', Boolean(listData?.pagination?.total >= 3));

    const priceFieldOk = listData?.products?.every((p) => typeof p.price === 'number');
    check('价格是 number 不是字符串', priceFieldOk);

    const hot = await api('GET', '/api/products?is_hot=true&limit=20');
    check('is_hot 筛选生效', (hot.body?.data?.products || []).every((p) => p.isHot === true));

    const search = await api('GET', '/api/products?search=小米');
    check('search 关键词命中', (search.body?.data?.products || []).length >= 1);

    const sortAsc = await api('GET', '/api/products?sort=price_asc&limit=20');
    const prices = (sortAsc.body?.data?.products || []).map((p) => p.price);
    const sorted = [...prices].sort((a, b) => a - b);
    check('price_asc 排序正确', JSON.stringify(prices) === JSON.stringify(sorted));

    const firstId = listData?.products?.[0]?.id;
    const detail = await api('GET', `/api/products/${firstId}`);
    check('商品详情 200', detail.status === 200, `实际 ${detail.status}`);
    check('详情带 reviews 数组', Array.isArray(detail.body?.data?.reviews));
    const view1 = detail.body?.data?.viewCount;
    const detail2 = await api('GET', `/api/products/${firstId}`);
    check('浏览数会自增', detail2.body?.data?.viewCount > view1, `${view1} → ${detail2.body?.data?.viewCount}`);

    const missing = await api('GET', '/api/products/999999');
    check('不存在的商品返回 404', missing.status === 404, `实际 ${missing.status}`);

    console.log('\n[4] 用户');
    const username = `tester${Date.now()}`;
    const register = await api('POST', '/api/users/register', {
      body: { username, password: 'test1234', email: `${username}@example.com` }
    });
    check('注册成功返回 201', register.status === 201, `实际 ${register.status}`);
    check('注册返回 token', typeof register.body?.data?.token === 'string');

    const dup = await api('POST', '/api/users/register', {
      body: { username, password: 'test1234', email: `${username}@example.com` }
    });
    check('重复注册被拦截', dup.status === 400, `实际 ${dup.status}`);

    const badLogin = await api('POST', '/api/users/login', {
      body: { username: 'demo', password: 'wrong-password' }
    });
    check('错误密码返回 401', badLogin.status === 401, `实际 ${badLogin.status}`);

    const login = await api('POST', '/api/users/login', {
      body: { username: 'demo', password: 'demo1234' }
    });
    check('演示账号登录成功', login.status === 200, `实际 ${login.status}`);
    check('登录不泄露密码字段', login.body?.data?.user?.password === undefined);
    const token = login.body?.data?.token;

    const profile = await api('GET', '/api/users/profile', { token });
    check('携带 token 可获取个人信息', profile.status === 200 && profile.body?.data?.username === 'demo');

    const noAuth = await api('GET', '/api/users/profile');
    check('无 token 访问个人信息返回 401', noAuth.status === 401, `实际 ${noAuth.status}`);

    console.log('\n[5] 购物车');
    const cartNoAuth = await api('GET', '/api/cart');
    check('未登录访问购物车 401', cartNoAuth.status === 401, `实际 ${cartNoAuth.status}`);

    const add = await api('POST', '/api/cart/add', { token, body: { product_id: firstId, quantity: 2 } });
    check('加入购物车成功', add.status === 200, `实际 ${add.status}`);
    check('购物车总数正确', add.body?.data?.totalCount >= 2, `实际 ${add.body?.data?.totalCount}`);
    const cartItemId = add.body?.data?.items?.[0]?.id;

    const update = await api('PUT', `/api/cart/update/${cartItemId}`, { token, body: { quantity: 3 } });
    check('修改数量成功', update.status === 200, `实际 ${update.status}`);
    const cartAfterUpdate = await api('GET', '/api/cart', { token });
    check('数量已更新为 3', cartAfterUpdate.body?.data?.items?.[0]?.quantity === 3);

    console.log('\n[6] 收货地址');
    const addr = await api('POST', '/api/addresses', {
      token,
      body: {
        name: '张三',
        phone: '13800138000',
        province: '安徽省',
        city: '合肥市',
        district: '蜀山区',
        detail: '某某路 1 号 2 栋 303',
        label: '家',
        is_default: true
      }
    });
    check('新增地址返回 201', addr.status === 201, `实际 ${addr.status} ${addr.body?.message || ''}`);
    const addressId = addr.body?.data?.id;
    check('新增地址标记为默认', addr.body?.data?.isDefault === true);

    const addrList = await api('GET', '/api/addresses', { token });
    check('地址列表包含新增地址', (addrList.body?.data || []).some((a) => a.id === addressId));

    const addrIncomplete = await api('POST', '/api/addresses', { token, body: { name: '李四' } });
    check('地址信息不完整返回 400', addrIncomplete.status === 400, `实际 ${addrIncomplete.status}`);

    console.log('\n[7] 订单');
    const productBefore = await Product.findByPk(firstId);
    const stockBefore = productBefore.stock;

    const order = await api('POST', '/api/orders/create', { token, body: { address_id: addressId } });
    check('下单成功返回 201', order.status === 201, `实际 ${order.status} ${order.body?.message || ''}`);
    check('订单号已生成', typeof order.body?.data?.orderNo === 'string');
    check('订单金额大于 0', order.body?.data?.totalAmount > 0);
    check('订单明细不为空', (order.body?.data?.items || []).length > 0);
    check('地址快照写入订单', order.body?.data?.receiverName === '张三', `实际 ${order.body?.data?.receiverName}`);
    const orderId = order.body?.data?.id;

    const productAfter = await Product.findByPk(firstId);
    check('下单后库存扣减', productAfter.stock === stockBefore - 3, `${stockBefore} → ${productAfter.stock}`);

    const cartEmptied = await api('GET', '/api/cart', { token });
    check('下单后购物车已清空', cartEmptied.body?.data?.totalCount === 0);

    const pay = await api('PUT', `/api/orders/${orderId}/pay`, { token, body: { payment_method: 'wechat' } });
    check('支付成功', pay.status === 200 && pay.body?.data?.status === 'paid', `实际 ${pay.status}`);

    const payAgain = await api('PUT', `/api/orders/${orderId}/pay`, { token, body: {} });
    check('重复支付被拦截', payAgain.status === 400, `实际 ${payAgain.status}`);

    const orders = await api('GET', '/api/orders?page=1&limit=5', { token });
    check('订单列表包含刚创建的订单', (orders.body?.data?.orders || []).some((o) => o.id === orderId));

    const cancel = await api('PUT', `/api/orders/${orderId}/cancel`, { token });
    check('取消订单成功', cancel.status === 200, `实际 ${cancel.status}`);
    const productRestored = await Product.findByPk(firstId);
    check('取消后库存回滚', productRestored.stock === stockBefore, `${productAfter.stock} → ${productRestored.stock}`);

    const otherOrder = await Order.findOne({ where: { order_id: orderId } });
    const foreign = await api('GET', `/api/orders/${orderId}`, { token: register.body?.data?.token });
    check('他人订单不可见（返回 404）', foreign.status === 404, `实际 ${foreign.status}`);
    check('取消后订单状态为 cancelled', otherOrder?.status === 'cancelled');
  } finally {
    server.close();
    await sequelize.close();
  }

  console.log(`\n结果: ${passed} 通过, ${failures.length} 失败`);
  if (failures.length) {
    console.log('失败项:');
    failures.forEach((f) => console.log(`  - ${f}`));
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error('测试执行异常:', err);
  process.exitCode = 1;
});
