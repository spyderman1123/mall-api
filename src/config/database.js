const { Sequelize } = require('sequelize');
require('dotenv').config({ path: __dirname + '/../../.env' });

const isProduction = process.env.NODE_ENV === 'production';

// 托管数据库（Neon / Render / Supabase）必须走 TLS，本地实例通常不开。
// 显式 DB_SSL=off 可关掉，DB_SSL=on 可强制打开。
const sslMode = process.env.DB_SSL ? process.env.DB_SSL.toLowerCase() : (isProduction ? 'on' : 'off');
const dialectOptions = sslMode === 'on'
  ? { ssl: { require: true, rejectUnauthorized: false } }
  : {};

const commonOptions = {
  dialect: 'postgres',
  logging: isProduction ? false : console.log,
  pool: {
    max: 5,
    min: 0,
    acquire: 30000,
    idle: 10000
  },
  dialectOptions,
  define: {
    timestamps: true,
    underscored: true,
    createdAt: 'created_at',
    updatedAt: 'updated_at'
  }
};

// 两种连法：平台注入的 DATABASE_URL（postgres://user:pass@host/db）优先，
// 否则退回逐个 DB_* 变量，方便本地开发。
const sequelize = process.env.DATABASE_URL
  ? new Sequelize(process.env.DATABASE_URL, commonOptions)
  : new Sequelize(
      process.env.DB_NAME || 'pagila',
      process.env.DB_USER || 'postgres',
      process.env.DB_PASSWORD || 'postgres',
      {
        ...commonOptions,
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 5432
      }
    );

const testConnection = async () => {
  try {
    await sequelize.authenticate();
    console.log('数据库连接成功');
  } catch (error) {
    console.error('数据库连接失败:', error.message);
  }
};

module.exports = { sequelize, testConnection };
