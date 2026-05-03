const express = require('express');
const router = express.Router();
const { Product, Category, Review, User } = require('../models');
const { Op } = require('sequelize');
const sequelize = require('../models').sequelize;

router.get('/', async (req, res) => {
  try {
    const {
      page = 1,
      limit = 12,
      category,
      search,
      sort = 'default',
      price_min,
      price_max,
      is_hot,
      is_new
    } = req.query;

    const where = { is_on_sale: true };

    if (category) {
      where.category_id = category;
    }

    if (search) {
      where.name = { [Op.iLike]: `%${search}%` };
    }

    if (price_min) {
      where.price = { ...where.price, [Op.gte]: parseFloat(price_min) };
    }

    if (price_max) {
      where.price = { ...where.price, [Op.lte]: parseFloat(price_max) };
    }

    if (is_hot === 'true') {
      where.is_hot = true;
    }

    if (is_new === 'true') {
      where.is_new = true;
    }

    let order = [['created_at', 'DESC']];
    switch (sort) {
      case 'sales':
        order = [['sold_count', 'DESC']];
        break;
      case 'price_asc':
        order = [['price', 'ASC']];
        break;
      case 'price_desc':
        order = [['price', 'DESC']];
        break;
      case 'rating':
        order = [['rating', 'DESC']];
        break;
    }

    const offset = (parseInt(page) - 1) * parseInt(limit);

    const { count, rows: products } = await Product.findAndCountAll({
      where,
      order,
      limit: parseInt(limit),
      offset,
      include: [{
        model: Category,
        as: 'category',
        attributes: ['category_id', 'name']
      }]
    });

    res.json({
      success: true,
      data: {
        products: products.map(p => p.toJSON()),
        pagination: {
          total: count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(count / parseInt(limit))
        }
      }
    });
  } catch (error) {
    console.error('获取商品列表错误:', error);
    res.status(500).json({ success: false, message: '获取商品列表失败' });
  }
});

router.get('/hot', async (req, res) => {
  try {
    const products = await Product.findAll({
      where: { is_on_sale: true, is_hot: true },
      order: [['sold_count', 'DESC']],
      limit: 8
    });

    res.json({
      success: true,
      data: products.map(p => p.toJSON())
    });
  } catch (error) {
    console.error('获取热门商品错误:', error);
    res.status(500).json({ success: false, message: '获取热门商品失败' });
  }
});

router.get('/new', async (req, res) => {
  try {
    const products = await Product.findAll({
      where: { is_on_sale: true, is_new: true },
      order: [['created_at', 'DESC']],
      limit: 8
    });

    res.json({
      success: true,
      data: products.map(p => p.toJSON())
    });
  } catch (error) {
    console.error('获取新品错误:', error);
    res.status(500).json({ success: false, message: '获取新品失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const product = await Product.findByPk(id, {
      include: [{
        model: Category,
        as: 'category',
        attributes: ['category_id', 'name']
      }]
    });

    if (!product) {
      return res.status(404).json({ success: false, message: '商品不存在' });
    }

    await product.increment('view_count');

    const reviews = await Review.findAll({
      where: { product_id: id },
      include: [{
        model: User,
        as: 'user',
        attributes: ['user_id', 'username', 'avatar']
      }],
      order: [['created_at', 'DESC']],
      limit: 10
    });

    const avgRating = await Review.findOne({
      where: { product_id: id },
      attributes: [[sequelize.fn('AVG', sequelize.col('rating')), 'avgRating']]
    });

    res.json({
      success: true,
      data: {
        ...product.toJSON(),
        reviews: reviews.map(r => r.toJSON()),
        reviewCount: reviews.length,
        avgRating: avgRating ? parseFloat(avgRating.avgRating) : 0
      }
    });
  } catch (error) {
    console.error('获取商品详情错误:', error);
    res.status(500).json({ success: false, message: '获取商品详情失败' });
  }
});

module.exports = router;