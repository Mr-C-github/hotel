import Database from 'better-sqlite3'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { hashPassword } from './auth.js'
import * as seed from './data/seed.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const dataDir = process.env.DATA_DIR || path.join(__dirname, '..', 'data')
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true })

export const dbFile = path.join(dataDir, 'hotel.db')
export const db = new Database(dbFile)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

db.exec(`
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
`)

const count = (t) => db.prepare(`SELECT COUNT(*) AS c FROM ${t}`).get().c

export function seedDatabase({ force = false } = {}) {
  const hasData = count('rooms') > 0
  if (hasData && !force) return { seeded: false }

  if (force) {
    db.exec(`
      DELETE FROM rooms; DELETE FROM members; DELETE FROM orders;
      DELETE FROM coupons; DELETE FROM my_coupons; DELETE FROM products;
      DELETE FROM redemptions; DELETE FROM admins;
    `)
  }

  const insertRoom = db.prepare(`
    INSERT INTO rooms (id,name,type,price,area,bed,capacity,floor,stock,rating,img,tags,desc,amenities,status)
    VALUES (@id,@name,@type,@price,@area,@bed,@capacity,@floor,@stock,@rating,@img,@tags,@desc,@amenities,@status)
  `)
  const insertMember = db.prepare(`
    INSERT INTO members (id,name,phone,level,points,joined,total_spend,orders_count)
    VALUES (@id,@name,@phone,@level,@points,@joined,@totalSpend,@orders)
  `)
  const insertOrder = db.prepare(`
    INSERT INTO orders (id,member,phone,room_id,room_name,check_in,check_out,nights,guests,amount,discount,status,created_at)
    VALUES (@id,@member,@phone,@roomId,@roomName,@checkIn,@checkOut,@nights,@guests,@amount,@discount,@status,@createdAt)
  `)
  const insertCoupon = db.prepare(`
    INSERT INTO coupons (id,name,type,value,threshold,total,used,valid_until,status)
    VALUES (@id,@name,@type,@value,@threshold,@total,@used,@validUntil,@status)
  `)
  const insertProduct = db.prepare(`
    INSERT INTO products (id,name,points,stock,sold,img,status)
    VALUES (@id,@name,@points,@stock,@sold,@img,@status)
  `)
  const insertAdmin = db.prepare(`
    INSERT INTO admins (username,password_hash,created_at) VALUES (?,?,?)
  `)

  const tx = db.transaction(() => {
    for (const r of seed.rooms) {
      insertRoom.run({ ...r, tags: JSON.stringify(r.tags), amenities: JSON.stringify(r.amenities) })
    }
    for (const m of seed.members) insertMember.run(m)
    for (const o of seed.orders) {
      insertOrder.run({ ...o, discount: o.discount ?? 0, remark: '' })
    }
    for (const c of seed.coupons) insertCoupon.run(c)
    for (const p of seed.products) insertProduct.run(p)
    for (const a of seed.admins) insertAdmin.run(a.username, hashPassword(a.password), new Date().toISOString())
  })
  tx()

  return { seeded: true, rooms: seed.rooms.length, orders: seed.orders.length }
}

/* ---------- 行 -> 对象转换 ---------- */
export const rowToRoom = (r) =>
  r && {
    id: r.id,
    name: r.name,
    type: r.type,
    price: r.price,
    area: r.area,
    bed: r.bed,
    capacity: r.capacity,
    floor: r.floor,
    stock: r.stock,
    rating: r.rating,
    img: r.img,
    tags: safeJson(r.tags),
    desc: r.desc,
    amenities: safeJson(r.amenities),
    status: r.status
  }

export const rowToMember = (m) =>
  m && {
    id: m.id,
    name: m.name,
    phone: m.phone,
    level: m.level,
    points: m.points,
    joined: m.joined,
    totalSpend: m.total_spend,
    orders: m.orders_count
  }

export const rowToOrder = (o) =>
  o && {
    id: o.id,
    member: o.member,
    phone: o.phone,
    roomId: o.room_id,
    roomName: o.room_name,
    checkIn: o.check_in,
    checkOut: o.check_out,
    nights: o.nights,
    guests: o.guests,
    amount: o.amount,
    discount: o.discount,
    status: o.status,
    createdAt: o.created_at,
    remark: o.remark
  }

export const rowToCoupon = (c) =>
  c && {
    id: c.id,
    name: c.name,
    type: c.type,
    value: c.value,
    threshold: c.threshold,
    total: c.total,
    used: c.used,
    validUntil: c.valid_until,
    status: c.status
  }

export const rowToProduct = (p) =>
  p && {
    id: p.id,
    name: p.name,
    points: p.points,
    stock: p.stock,
    sold: p.sold,
    img: p.img,
    status: p.status
  }

export const rowToMyCoupon = (mc) =>
  mc && {
    id: mc.coupon_id,
    rowId: mc.id,
    ownCode: mc.code,
    claimedAt: mc.claimed_at
  }

function safeJson(s) {
  try {
    const v = JSON.parse(s || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
