const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');

const Address = sequelize.define('Address', {
  address_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'user_id'
    },
    field: 'user_id'
  },
  receiver_name: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: 'receiver_name'
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: false
  },
  province: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  city: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  district: {
    type: DataTypes.STRING(50),
    allowNull: false
  },
  detail_address: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'detail_address'
  },
  postal_code: {
    type: DataTypes.STRING(10),
    field: 'postal_code'
  },
  label: {
    type: DataTypes.STRING(20)
  },
  is_default: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_default'
  }
}, {
  tableName: 'addresses',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at'
});

Address.prototype.toJSON = function() {
  return {
    id: this.address_id,
    userId: this.user_id,
    name: this.receiver_name,
    phone: this.phone,
    province: this.province,
    city: this.city,
    district: this.district,
    detail: this.detail_address,
    postalCode: this.postal_code,
    label: this.label,
    isDefault: this.is_default
  };
};

module.exports = Address;