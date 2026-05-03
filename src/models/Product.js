const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Product = sequelize.define('Product', {
  product_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING(200),
    allowNull: false
  },
  subtitle: {
    type: DataTypes.STRING(500)
  },
  price: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false
  },
  original_price: {
    type: DataTypes.DECIMAL(10, 2),
    field: 'original_price'
  },
  cost: {
    type: DataTypes.DECIMAL(10, 2)
  },
  stock: {
    type: DataTypes.INTEGER,
    defaultValue: 0
  },
  sold_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'sold_count'
  },
  view_count: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'view_count'
  },
  rating: {
    type: DataTypes.DECIMAL(2, 1),
    defaultValue: 5.0
  },
  category_id: {
    type: DataTypes.INTEGER,
    references: {
      model: 'categories',
      key: 'category_id'
    },
    field: 'category_id'
  },
  description: {
    type: DataTypes.TEXT
  },
  main_image: {
    type: DataTypes.STRING(255),
    field: 'main_image'
  },
  images: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  },
  is_on_sale: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_on_sale'
  },
  is_hot: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_hot'
  },
  is_new: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_new'
  }
}, {
  tableName: 'products',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

Product.prototype.toJSON = function() {
  return {
    id: this.product_id,
    name: this.name,
    subtitle: this.subtitle,
    price: parseFloat(this.price),
    originalPrice: this.original_price ? parseFloat(this.original_price) : null,
    cost: this.cost ? parseFloat(this.cost) : null,
    stock: this.stock,
    soldCount: this.sold_count,
    viewCount: this.view_count,
    rating: parseFloat(this.rating),
    categoryId: this.category_id,
    description: this.description,
    mainImage: this.main_image,
    images: this.images || [],
    isOnSale: this.is_on_sale,
    isHot: this.is_hot,
    isNew: this.is_new,
    createdAt: this.created_at
  };
};

module.exports = Product;