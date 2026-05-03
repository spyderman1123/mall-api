const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const OrderItem = sequelize.define('OrderItem', {
  order_item_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  order_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'orders',
      key: 'order_id'
    },
    field: 'order_id'
  },
  product_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'products',
      key: 'product_id'
    },
    field: 'product_id'
  },
  product_name: {
    type: DataTypes.STRING(200),
    allowNull: false,
    field: 'product_name'
  },
  sku_id: {
    type: DataTypes.INTEGER,
    field: 'sku_id'
  },
  sku_attributes: {
    type: DataTypes.JSONB,
    field: 'sku_attributes'
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  quantity: {
    type: DataTypes.INTEGER,
    allowNull: false
  },
  subtotal: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  }
}, {
  tableName: 'order_items',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

OrderItem.prototype.toJSON = function() {
  return {
    id: this.order_item_id,
    orderId: this.order_id,
    productId: this.product_id,
    productName: this.product_name,
    skuId: this.sku_id,
    skuAttributes: this.sku_attributes,
    price: parseFloat(this.price),
    quantity: this.quantity,
    subtotal: parseFloat(this.subtotal)
  };
};

module.exports = OrderItem;