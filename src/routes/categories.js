const express = require('express');
const router = express.Router();
const { Category } = require('../models');

router.get('/', async (req, res) => {
  try {
    const categories = await Category.findAll({
      where: { is_active: true },
      order: [['sort_order', 'ASC'], ['category_id', 'ASC']]
    });

    const formattedCategories = categories.map(c => c.toJSON());

    const tree = [];
    const map = {};

    formattedCategories.forEach(cat => {
      map[cat.id] = { ...cat, children: [] };
    });

    formattedCategories.forEach(cat => {
      if (cat.parentId) {
        if (map[cat.parentId]) {
          map[cat.parentId].children.push(map[cat.id]);
        }
      } else {
        tree.push(map[cat.id]);
      }
    });

    res.json({
      success: true,
      data: tree
    });
  } catch (error) {
    console.error('获取分类列表错误:', error);
    res.status(500).json({ success: false, message: '获取分类列表失败' });
  }
});

router.get('/:id', async (req, res) => {
  try {
    const { id } = req.params;

    const category = await Category.findByPk(id);
    if (!category) {
      return res.status(404).json({ success: false, message: '分类不存在' });
    }

    res.json({
      success: true,
      data: category.toJSON()
    });
  } catch (error) {
    console.error('获取分类详情错误:', error);
    res.status(500).json({ success: false, message: '获取分类详情失败' });
  }
});

module.exports = router;