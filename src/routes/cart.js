const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { Cart, CartItem, Product } = require('../models');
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
    let cart = await Cart.findOne({
      where: { user_id: req.userId },
      include: [{
        model: CartItem,
        as: 'items',
        include: [{
          model: Product,
          as: 'product'
        }]
      }]
    });

    if (!cart) {
      cart = await Cart.create({ user_id: req.userId });
    }

    // 新建的 cart 没有 items 关联数据，统一兜底成空数组，避免 reduce 崩在 undefined 上
    const items = cart.items || [];

    const totalPrice = items.reduce((sum, item) => {
      return sum + parseFloat(item.product.price) * item.quantity;
    }, 0);

    res.json({
      success: true,
      data: {
        items: items.map(item => ({
          id: item.cart_item_id,
          productId: item.product_id,
          quantity: item.quantity,
          product: item.product.toJSON(),
          subtotal: parseFloat(item.product.price) * item.quantity
        })),
        totalPrice,
        totalCount: items.reduce((sum, item) => sum + item.quantity, 0)
      }
    });
  } catch (error) {
    console.error('获取购物车错误:', error);
    res.status(500).json({ success: false, message: '获取购物车失败' });
  }
});

router.post('/add', authMiddleware, async (req, res) => {
  try {
    const { product_id, quantity = 1 } = req.body;

    const product = await Product.findByPk(product_id);
    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    if (product.stock < quantity) {
      return res.status(400).json({ success: false, message: '库存不足' });
    }

    let cart = await Cart.findOne({ where: { user_id: req.userId } });
    if (!cart) {
      cart = await Cart.create({ user_id: req.userId });
    }

    const existingItem = await CartItem.findOne({
      where: {
        cart_id: cart.cart_id,
        product_id
      }
    });

    if (existingItem) {
      existingItem.quantity += quantity;
      await existingItem.save();
    } else {
      await CartItem.create({
        cart_id: cart.cart_id,
        product_id,
        quantity
      });
    }

    const updatedCart = await Cart.findByPk(cart.cart_id, {
      include: [{
        model: CartItem,
        as: 'items',
        include: [{ model: Product, as: 'product' }]
      }]
    });

    const totalPrice = updatedCart.items.reduce((sum, item) => {
      return sum + parseFloat(item.product.price) * item.quantity;
    }, 0);

    res.json({
      success: true,
      message: '添加成功',
      data: {
        items: updatedCart.items.map(item => ({
          id: item.cart_item_id,
          productId: item.product_id,
          quantity: item.quantity,
          product: item.product.toJSON(),
          subtotal: parseFloat(item.product.price) * item.quantity
        })),
        totalPrice,
        totalCount: updatedCart.items.reduce((sum, item) => sum + item.quantity, 0)
      }
    });
  } catch (error) {
    console.error('添加购物车错误:', error);
    res.status(500).json({ success: false, message: '添加购物车失败' });
  }
});

router.put('/update/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { quantity } = req.body;

    const cart = await Cart.findOne({ where: { user_id: req.userId } });
    if (!cart) {
      return res.status(404).json({ success: false, message: '购物车不存在' });
    }

    const cartItem = await CartItem.findOne({
      where: {
        cart_item_id: id,
        cart_id: cart.cart_id
      }
    });

    if (!cartItem) {
      return res.status(404).json({ success: false, message: '购物车商品不存在' });
    }

    if (quantity <= 0) {
      await cartItem.destroy();
    } else {
      cartItem.quantity = quantity;
      await cartItem.save();
    }

    res.json({
      success: true,
      message: '更新成功'
    });
  } catch (error) {
    console.error('更新购物车错误:', error);
    res.status(500).json({ success: false, message: '更新购物车失败' });
  }
});

router.delete('/remove/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const cart = await Cart.findOne({ where: { user_id: req.userId } });
    if (!cart) {
      return res.status(404).json({ success: false, message: '购物车不存在' });
    }

    await CartItem.destroy({
      where: {
        cart_item_id: id,
        cart_id: cart.cart_id
      }
    });

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除购物车商品错误:', error);
    res.status(500).json({ success: false, message: '删除失败' });
  }
});

router.delete('/clear', authMiddleware, async (req, res) => {
  try {
    const cart = await Cart.findOne({ where: { user_id: req.userId } });
    if (cart) {
      await CartItem.destroy({ where: { cart_id: cart.cart_id } });
    }

    res.json({
      success: true,
      message: '清空成功'
    });
  } catch (error) {
    console.error('清空购物车错误:', error);
    res.status(500).json({ success: false, message: '清空失败' });
  }
});

module.exports = router;