-- Cloudflare D1 schema（与本地 SQLite 版一致）
-- 一般无需手动执行：Worker 首次请求会自动建表并写入种子数据
-- 如需手动执行： npx wrangler d1 execute hotel-db --remote --file=./schema.sql

CREATE TABLE IF NOT EXISTS rooms (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  price INTEGER NOT NULL,
  area INTEGER DEFAULT 0,
  bed TEXT DEFAULT '',
  capacity INTEGER DEFAULT 2,
  floor TEXT DEFAULT '',
  stock INTEGER DEFAULT 0,
  rating REAL DEFAULT 4.8,
  img TEXT DEFAULT 'hotel1.jpg',
  tags TEXT DEFAULT '[]',
  desc TEXT DEFAULT '',
  amenities TEXT DEFAULT '[]',
  status TEXT DEFAULT '在售'
);

CREATE TABLE IF NOT EXISTS members (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  phone TEXT NOT NULL UNIQUE,
  level TEXT DEFAULT '普通',
  points INTEGER DEFAULT 0,
  joined TEXT DEFAULT '',
  total_spend INTEGER DEFAULT 0,
  orders_count INTEGER DEFAULT 0,
  password_hash TEXT DEFAULT NULL
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  member TEXT NOT NULL,
  phone TEXT NOT NULL,
  room_id TEXT NOT NULL,
  room_name TEXT NOT NULL,
  check_in TEXT NOT NULL,
  check_out TEXT NOT NULL,
  nights INTEGER DEFAULT 1,
  guests INTEGER DEFAULT 1,
  amount INTEGER DEFAULT 0,
  discount INTEGER DEFAULT 0,
  status TEXT DEFAULT '待入住',
  created_at TEXT DEFAULT '',
  remark TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS coupons (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL,
  value INTEGER DEFAULT 0,
  threshold INTEGER DEFAULT 0,
  total INTEGER DEFAULT 0,
  used INTEGER DEFAULT 0,
  valid_until TEXT DEFAULT '',
  status TEXT DEFAULT '进行中'
);

CREATE TABLE IF NOT EXISTS my_coupons (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  coupon_id TEXT NOT NULL,
  code TEXT NOT NULL,
  claimed_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  stock INTEGER DEFAULT 0,
  sold INTEGER DEFAULT 0,
  img TEXT DEFAULT 'hotel1.jpg',
  status TEXT DEFAULT '上架'
);

CREATE TABLE IF NOT EXISTS redemptions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  phone TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  points INTEGER DEFAULT 0,
  created_at TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS admins (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TEXT DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone);
CREATE INDEX IF NOT EXISTS idx_mycoupons_phone ON my_coupons(phone);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mycoupons_unique ON my_coupons(phone, coupon_id);
