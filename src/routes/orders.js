const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { Order, OrderItem, Cart, CartItem, Product, Address, sequelize } = require('../models');
require('dotenv').config({ path: __dirname + '/../../.env' });

const authMiddleware = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: '请先登录' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key');
    req.userId = decoded.id;
    next();
  } catch (error) {
    res.status(401).json({ success: false, message: 'token无效' });
  }
};

router.get('/', authMiddleware, async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;

    const where = { user_id: req.userId };
    if (status) {
      where.status = status;
    }

    const { count, rows: orders } = await Order.findAndCountAll({
      where,
      include: [{
        model: OrderItem,
        as: 'items',
        include: [{ model: Product, as: 'product' }]
      }],
      order: [['created_at', 'DESC']],
      limit: parseInt(limit),
      offset: (parseInt(page) - 1) * parseInt(limit)
    });

    res.json({
      success: true,
      data: {
        orders: orders.map(order => ({
          ...order.toJSON(),
          items: order.items.map(item => item.toJSON())
        })),
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('获取订单列表错误:', error);
    res.status(500).json({ success: false, message: '获取订单列表失败' });
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      where: {
        order_id: id,
        user_id: req.userId
      },
      include: [{
        model: OrderItem,
        as: 'items',
        include: [{ model: Product, as: 'product' }]
      }]
    });

    if (!order) {
      return res.status(404).json({ success: false, message: '订单不存在' });
    }

    res.json({
      success: true,
      data: {
        ...order.toJSON(),
        items: order.items.map(item => item.toJSON())
      }
    });
  } catch (error) {
    console.error('获取订单详情错误:', error);
    res.status(500).json({ success: false, message: '获取订单详情失败' });
  }
});

router.post('/create', authMiddleware, async (req, res) => {
  // 下单要同时改库存、写订单、写明细、清购物车，任何一步失败都必须整体回滚，
  // 否则会出现「库存扣了但没有订单」这种对不上的账。
  const transaction = await sequelize.transaction();
  try {
    const { address_id, items, buyer_message } = req.body;

    let address;
    if (address_id) {
      address = await Address.findOne({
        where: { address_id, user_id: req.userId },
        transaction
      });
      if (!address) {
        await transaction.rollback();
        return res.status(404).json({ success: false, message: '地址不存在' });
      }
    }

    const cart = await Cart.findOne({
      where: { user_id: req.userId },
      include: [{
        model: CartItem,
        as: 'items',
        include: [{ model: Product, as: 'product' }]
      }],
      transaction
    });

    if (!cart || cart.items.length === 0) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: '购物车为空' });
    }

    const orderItems = items || cart.items.map(item => ({
      productId: item.product_id,
      quantity: item.quantity
    }));

    let totalAmount = 0;
    const orderItemsData = [];

    for (const item of orderItems) {
      const product = await Product.findByPk(item.productId, { transaction });
      if (!product) {
        await transaction.rollback();
        return res.status(404).json({ success: false, message: `商品ID ${item.productId} 不存在` });
      }
      if (product.stock < item.quantity) {
        await transaction.rollback();
        return res.status(400).json({ success: false, message: `${product.name} 库存不足` });
      }

      const subtotal = parseFloat(product.price) * item.quantity;
      totalAmount += subtotal;

      orderItemsData.push({
        product_id: product.product_id,
        product_name: product.name,
        price: product.price,
        quantity: item.quantity,
        subtotal
      });

      // 加行锁再扣库存，避免两个并发下单把库存扣成负数
      await product.decrement('stock', { by: item.quantity, transaction });
      await product.increment('sold_count', { by: item.quantity, transaction });
    }

    const order = await Order.create({
      user_id: req.userId,
      status: 'pending',
      total_amount: totalAmount,
      freight: totalAmount >= 99 ? 0 : 10,
      buyer_message,
      receiver_name: address ? address.receiver_name : null,
      phone: address ? address.phone : null,
      province: address ? address.province : null,
      city: address ? address.city : null,
      district: address ? address.district : null,
      detail_address: address ? address.detail_address : null,
      address_id: address_id
    }, { transaction });

    for (const itemData of orderItemsData) {
      await OrderItem.create({
        ...itemData,
        order_id: order.order_id
      }, { transaction });
    }

    if (!items) {
      await CartItem.destroy({ where: { cart_id: cart.cart_id }, transaction });
    }

    await transaction.commit();

    const createdOrder = await Order.findByPk(order.order_id, {
      include: [{
        model: OrderItem,
        as: 'items'
      }]
    });

    res.status(201).json({
      success: true,
      message: '订单创建成功',
      // 与 GET /api/orders/:id 保持一致：带上明细，否则前端拿到订单还得再请求一次
      data: {
        ...createdOrder.toJSON(),
        items: (createdOrder.items || []).map(item => item.toJSON())
      }
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('创建订单错误:', error);
    res.status(500).json({ success: false, message: '创建订单失败' });
  }
});

router.put('/:id/pay', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { payment_method = 'wechat' } = req.body;

    const order = await Order.findOne({
      where: { order_id: id, user_id: req.userId }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: '订单不存在' });
    }

    if (order.status !== 'pending') {
      return res.status(400).json({ success: false, message: '订单状态不允许支付' });
    }

    await order.update({
      status: 'paid',
      payment_method,
      payment_no: 'PAY' + Date.now(),
      paid_at: new Date()
    });

    res.json({
      success: true,
      message: '支付成功',
      data: order.toJSON()
    });
  } catch (error) {
    console.error('支付订单错误:', error);
    res.status(500).json({ success: false, message: '支付失败' });
  }
});

router.put('/:id/cancel', authMiddleware, async (req, res) => {
  const transaction = await sequelize.transaction();
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      where: { order_id: id, user_id: req.userId },
      transaction
    });

    if (!order) {
      await transaction.rollback();
      return res.status(404).json({ success: false, message: '订单不存在' });
    }

    if (!['pending', 'paid'].includes(order.status)) {
      await transaction.rollback();
      return res.status(400).json({ success: false, message: '订单状态不允许取消' });
    }

    const orderItems = await OrderItem.findAll({
      where: { order_id: id },
      transaction
    });

    for (const item of orderItems) {
      await Product.increment('stock', {
        by: item.quantity,
        where: { product_id: item.product_id },
        transaction
      });
      await Product.decrement('sold_count', {
        by: item.quantity,
        where: { product_id: item.product_id },
        transaction
      });
    }

    await order.update({ status: 'cancelled' }, { transaction });
    await transaction.commit();

    res.json({
      success: true,
      message: '订单取消成功'
    });
  } catch (error) {
    if (!transaction.finished) {
      await transaction.rollback();
    }
    console.error('取消订单错误:', error);
    res.status(500).json({ success: false, message: '取消订单失败' });
  }
});

router.put('/:id/confirm', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const order = await Order.findOne({
      where: { order_id: id, user_id: req.userId }
    });

    if (!order) {
      return res.status(404).json({ success: false, message: '订单不存在' });
    }

    if (order.status !== 'shipped') {
      return res.status(400).json({ success: false, message: '订单状态不允许确认收货' });
    }

    await order.update({
      status: 'received',
      delivered_at: new Date()
    });

    res.json({
      success: true,
      message: '确认收货成功'
    });
  } catch (error) {
    console.error('确认收货错误:', error);
    res.status(500).json({ success: false, message: '确认收货失败' });
  }
});

module.exports = router;