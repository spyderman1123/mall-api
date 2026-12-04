/**
 * 建表 + 灌入演示数据。
 *
 *   npm run db:init            建表（已存在则增量同步），没有数据时灌种子
 *   npm run db:init -- --reset 删表重建，数据清空重灌
 *
 * 生产环境请改用迁移工具（sequelize-cli / umzug），不要在线上跑 sync({ alter: true })。
 */

const { sequelize, Category, Product, Review, User, Cart } = require('../src/models');

const RESET = process.argv.includes('--reset');

const categories = [
  { name: '手机数码', sort_order: 1 },
  { name: '电脑办公', sort_order: 2 },
  { name: '家居生活', sort_order: 3 },
  { name: '食品生鲜', sort_order: 4 }
];

const children = {
  手机数码: ['智能手机', '蓝牙耳机'],
  电脑办公: ['笔记本电脑', '键盘鼠标']
};

const products = [
  {
    name: '小米 14 Pro 16GB+512GB',
    subtitle: '骁龙8Gen3 / 2K 屏幕 / 徕卡光学',
    price: 4999, original_price: 5499, cost: 3800, stock: 120,
    category: '智能手机', is_hot: true, is_new: true, rating: 4.8,
    main_image: 'https://picsum.photos/seed/phone1/600/600',
    description: '年度旗舰，2K 全等深微曲屏，徕卡三摄，支持 120W 快充。'
  },
  {
    name: 'iPhone 15 128GB 蓝色',
    subtitle: 'A16 仿生芯片 / 灵动岛',
    price: 5199, original_price: 5999, cost: 4300, stock: 80,
    category: '智能手机', is_hot: true, rating: 4.9,
    main_image: 'https://picsum.photos/seed/phone2/600/600',
    description: '6.1 英寸超视网膜屏，4800 万像素主摄，Type-C 接口。'
  },
  {
    name: 'AirPods Pro 2 USB-C',
    subtitle: '主动降噪 / 自适应通透',
    price: 1499, original_price: 1899, cost: 1100, stock: 200,
    category: '蓝牙耳机', is_new: true, rating: 4.7,
    main_image: 'https://picsum.photos/seed/earphone1/600/600',
    description: 'H2 芯片，降噪能力翻倍，支持自适应通透模式与个性化空间音频。'
  },
  {
    name: 'Redmi Book Pro 15 锐龙版',
    subtitle: 'R7-7840HS / 16G / 512G',
    price: 4299, original_price: 4699, cost: 3600, stock: 45,
    category: '笔记本电脑', is_hot: true, rating: 4.6,
    main_image: 'https://picsum.photos/seed/laptop1/600/600',
    description: '3.2K 120Hz 高刷屏，全金属机身，标压处理器性能释放 54W。'
  },
  {
    name: 'MacBook Air 13 M3 8+256',
    subtitle: 'M3 芯片 / 18 小时续航',
    price: 7999, original_price: 8999, cost: 6800, stock: 30,
    category: '笔记本电脑', is_new: true, rating: 4.9,
    main_image: 'https://picsum.photos/seed/laptop2/600/600',
    description: '1.24kg 轻薄机身，无风扇设计，剪辑与办公都能扛。'
  },
  {
    name: '罗技 MX Master 3S',
    subtitle: '8000DPI / 静音按键',
    price: 699, original_price: 799, cost: 480, stock: 150,
    category: '键盘鼠标', rating: 4.8,
    main_image: 'https://picsum.photos/seed/mouse1/600/600',
    description: 'MagSpeed 电磁滚轮，可同时连接三台设备，静音点击。'
  },
  {
    name: '人体工学椅 网布款',
    subtitle: '4D 扶手 / 腰托可调',
    price: 1299, original_price: 1699, cost: 800, stock: 60,
    category: '家居生活', is_hot: true, rating: 4.5,
    main_image: 'https://picsum.photos/seed/chair1/600/600',
    description: '进口网布透气，腰托四向调节，适合长时间伏案。'
  },
  {
    name: '记忆棉护颈枕',
    subtitle: '慢回弹 / 可拆洗',
    price: 129, original_price: 199, cost: 60, stock: 300,
    category: '家居生活', is_new: true, rating: 4.4,
    main_image: 'https://picsum.photos/seed/pillow1/600/600',
    description: '慢回弹记忆棉，贴合颈椎曲线，枕套可拆洗。'
  },
  {
    name: '阿拉比卡咖啡豆 500g',
    subtitle: '中深烘焙 / 现烘现发',
    price: 89, cost: 45, stock: 500,
    category: '食品生鲜', rating: 4.6,
    main_image: 'https://picsum.photos/seed/coffee1/600/600',
    description: '云南保山阿拉比卡，中深烘焙，坚果与黑巧风味。'
  },
  {
    name: '阳光玫瑰葡萄 2斤装',
    subtitle: '现摘直发 / 冷链配送',
    price: 59, original_price: 79, cost: 30, stock: 0,
    category: '食品生鲜', rating: 4.3, is_on_sale: false,
    main_image: 'https://picsum.photos/seed/grape1/600/600',
    description: '当季现摘，糖度 18 以上，顺丰冷链。（演示下架商品）'
  }
];

async function seed() {
  const categoryMap = {};

  for (const item of categories) {
    const [row] = await Category.findOrCreate({
      where: { name: item.name },
      defaults: { sort_order: item.sort_order }
    });
    categoryMap[item.name] = row;
  }

  for (const [parentName, childNames] of Object.entries(children)) {
    for (let i = 0; i < childNames.length; i += 1) {
      const childName = childNames[i];
      const [row] = await Category.findOrCreate({
        where: { name: childName },
        defaults: { parent_id: categoryMap[parentName].category_id, sort_order: i + 1 }
      });
      categoryMap[childName] = row;
    }
  }

  for (const item of products) {
    const { category, ...fields } = item;
    await Product.findOrCreate({
      where: { name: fields.name },
      defaults: {
        ...fields,
        category_id: categoryMap[category].category_id,
        images: [fields.main_image]
      }
    });
  }

  const [demoUser] = await User.findOrCreate({
    where: { username: 'demo' },
    defaults: {
      username: 'demo',
      password: 'demo1234',
      email: 'demo@example.com',
      phone: '13800138000',
      real_name: '演示账号'
    }
  });

  await Cart.findOrCreate({ where: { user_id: demoUser.user_id } });

  const reviewSeeds = [
    { productName: products[0].name, rating: 5, content: '屏幕素质确实顶，续航一天够用。' },
    { productName: products[0].name, rating: 4, content: '拍照不错，就是有点重。' },
    { productName: products[1].name, rating: 5, content: '换到 Type-C 之后方便太多了。' },
    { productName: products[3].name, rating: 4, content: '这个价位性能释放算优秀。' }
  ];

  for (const item of reviewSeeds) {
    const product = await Product.findOne({ where: { name: item.productName } });
    if (!product) continue;
    await Review.findOrCreate({
      where: { product_id: product.product_id, user_id: demoUser.user_id, content: item.content },
      defaults: { rating: item.rating, images: [] }
    });
  }

  return {
    categories: await Category.count(),
    products: await Product.count(),
    reviews: await Review.count(),
    users: await User.count()
  };
}

(async () => {
  try {
    await sequelize.authenticate();
    console.log('数据库连接成功');

    if (RESET) {
      console.log('--reset：重建所有表');
      await sequelize.sync({ force: true });
    } else {
      await sequelize.sync({ alter: true });
      console.log('表结构已同步');
    }

    const existing = await Product.count();
    if (existing > 0 && !RESET) {
      console.log(`已有 ${existing} 条商品数据，跳过种子。要重建请加 --reset`);
    } else {
      const stats = await seed();
      console.log('种子数据写入完成:', stats);
    }

    console.log('演示账号: demo / demo1234');
  } catch (error) {
    console.error('初始化失败:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
  }
})();
