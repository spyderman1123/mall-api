const { DataTypes } = require('sequelize');
const { sequelize } = require('../config/database');
const { v4: uuidv4 } = require('uuid');

const Order = sequelize.define('Order', {
  order_id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  order_no: {
    type: DataTypes.STRING(50),
    allowNull: false,
    unique: true
  },
  user_id: {
    type: DataTypes.INTEGER,
    references: {
      model: 'users',
      key: 'user_id'
    },
    field: 'user_id'
  },
  status: {
    type: DataTypes.STRING(20),
    defaultValue: 'pending'
  },
  total_amount: {
    type: DataTypes.DECIMAL(10, 2),
    allowNull: false,
    field: 'total_amount'
  },
  discount_amount: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0,
    field: 'discount_amount'
  },
  freight: {
    type: DataTypes.DECIMAL(10, 2),
    defaultValue: 0
  },
  payment_method: {
    type: DataTypes.STRING(20),
    field: 'payment_method'
  },
  payment_no: {
    type: DataTypes.STRING(100),
    field: 'payment_no'
  },
  paid_at: {
    type: DataTypes.DATE,
    field: 'paid_at'
  },
  address_id: {
    type: DataTypes.INTEGER,
    references: {
      model: 'addresses',
      key: 'address_id'
    },
    field: 'address_id'
  },
  receiver_name: {
    type: DataTypes.STRING(50),
    field: 'receiver_name'
  },
  phone: {
    type: DataTypes.STRING(20)
  },
  province: {
    type: DataTypes.STRING(50)
  },
  city: {
    type: DataTypes.STRING(50)
  },
  district: {
    type: DataTypes.STRING(50)
  },
  detail_address: {
    type: DataTypes.STRING(255),
    field: 'detail_address'
  },
  buyer_message: {
    type: DataTypes.STRING(500),
    field: 'buyer_message'
  },
  shipped_at: {
    type: DataTypes.DATE,
    field: 'shipped_at'
  },
  delivered_at: {
    type: DataTypes.DATE,
    field: 'delivered_at'
  },
  completed_at: {
    type: DataTypes.DATE,
    field: 'completed_at'
  }
}, {
  tableName: 'orders',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: 'updated_at',
  hooks: {
    // 用 beforeValidate 而不是 beforeCreate：Sequelize 先校验再执行 beforeCreate，
    // 用 beforeCreate 会先撞上 order_no 的非空校验，订单永远创建不出来。
    beforeValidate: (order) => {
      if (!order.order_no) {
        order.order_no = 'ORD' + Date.now() + uuidv4().slice(0, 8).toUpperCase();
      }
    }
  }
});

Order.STATUS = {
  PENDING: 'pending',
  PAID: 'paid',
  SHIPPED: 'shipped',
  RECEIVED: 'received',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled'
};

Order.prototype.toJSON = function() {
  return {
    id: this.order_id,
    orderNo: this.order_no,
    userId: this.user_id,
    status: this.status,
    totalAmount: parseFloat(this.total_amount),
    discountAmount: parseFloat(this.discount_amount),
    freight: parseFloat(this.freight),
    paymentMethod: this.payment_method,
    paymentNo: this.payment_no,
    paidAt: this.paid_at,
    addressId: this.address_id,
    receiverName: this.receiver_name,
    phone: this.phone,
    province: this.province,
    city: this.city,
    district: this.district,
    detailAddress: this.detail_address,
    buyerMessage: this.buyer_message,
    shippedAt: this.shipped_at,
    deliveredAt: this.delivered_at,
    completedAt: this.completed_at,
    createdAt: this.created_at
  };
};

module.exports = Order;