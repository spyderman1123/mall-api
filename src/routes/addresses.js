const express = require('express');
const router = express.Router();
const jwt = require('jsonwebtoken');
const { Address } = require('../models');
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
    const addresses = await Address.findAll({
      where: { user_id: req.userId },
      order: [['is_default', 'DESC'], ['created_at', 'DESC']]
    });

    res.json({
      success: true,
      data: addresses.map(a => a.toJSON())
    });
  } catch (error) {
    console.error('获取地址列表错误:', error);
    res.status(500).json({ success: false, message: '获取地址列表失败' });
  }
});

router.get('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const address = await Address.findOne({
      where: { address_id: id, user_id: req.userId }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: '地址不存在' });
    }

    res.json({
      success: true,
      data: address.toJSON()
    });
  } catch (error) {
    console.error('获取地址详情错误:', error);
    res.status(500).json({ success: false, message: '获取地址详情失败' });
  }
});

router.post('/', authMiddleware, async (req, res) => {
  try {
    const { name, phone, province, city, district, detail, postal_code, label, is_default } = req.body;

    if (!name || !phone || !province || !city || !district || !detail) {
      return res.status(400).json({ success: false, message: '请填写完整的收货信息' });
    }

    if (is_default) {
      await Address.update(
        { is_default: false },
        { where: { user_id: req.userId } }
      );
    }

    const address = await Address.create({
      user_id: req.userId,
      receiver_name: name,
      phone,
      province,
      city,
      district,
      detail_address: detail,
      postal_code,
      label,
      is_default: is_default || false
    });

    res.status(201).json({
      success: true,
      message: '添加成功',
      data: address.toJSON()
    });
  } catch (error) {
    console.error('添加地址错误:', error);
    res.status(500).json({ success: false, message: '添加失败' });
  }
});

router.put('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;
    const { name, phone, province, city, district, detail, postal_code, label, is_default } = req.body;

    const address = await Address.findOne({
      where: { address_id: id, user_id: req.userId }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: '地址不存在' });
    }

    if (is_default) {
      await Address.update(
        { is_default: false },
        { where: { user_id: req.userId } }
      );
    }

    await address.update({
      receiver_name: name || address.receiver_name,
      phone: phone || address.phone,
      province: province || address.province,
      city: city || address.city,
      district: district || address.district,
      detail_address: detail || address.detail_address,
      postal_code: postal_code || address.postal_code,
      label: label || address.label,
      is_default: is_default !== undefined ? is_default : address.is_default
    });

    res.json({
      success: true,
      message: '更新成功',
      data: address.toJSON()
    });
  } catch (error) {
    console.error('更新地址错误:', error);
    res.status(500).json({ success: false, message: '更新失败' });
  }
});

router.put('/:id/default', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const address = await Address.findOne({
      where: { address_id: id, user_id: req.userId }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: '地址不存在' });
    }

    await Address.update(
      { is_default: false },
      { where: { user_id: req.userId } }
    );

    await address.update({ is_default: true });

    res.json({
      success: true,
      message: '设置成功'
    });
  } catch (error) {
    console.error('设置默认地址错误:', error);
    res.status(500).json({ success: false, message: '设置失败' });
  }
});

router.delete('/:id', authMiddleware, async (req, res) => {
  try {
    const { id } = req.params;

    const address = await Address.findOne({
      where: { address_id: id, user_id: req.userId }
    });

    if (!address) {
      return res.status(404).json({ success: false, message: '地址不存在' });
    }

    await address.destroy();

    res.json({
      success: true,
      message: '删除成功'
    });
  } catch (error) {
    console.error('删除地址错误:', error);
    res.status(500).json({ success: false, message: '删除失败' });
  }
});

module.exports = router;