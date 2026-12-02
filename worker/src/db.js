// D1 数据访问层：建表、种子数据、行映射
import * as seed from './seed.js'
import { hashPassword } from './auth.js'

/* ---------------- 基础封装 ---------------- */
export const q = {
  first: async (env, sql, ...args) => env.DB.prepare(sql).bind(...args).first(),
  all: async (env, sql, ...args) => {
    const res = await env.DB.prepare(sql).bind(...args).all()
    return (res && res.results) || []
  },
  run: async (env, sql, ...args) => env.DB.prepare(sql).bind(...args).run(),
  batch: async (env, statements) => env.DB.batch(statements)
}

export async function count(env, table) {
  const row = await q.first(env, `SELECT COUNT(*) AS c FROM ${table}`)
  return row ? row.c : 0
}

/* ---------------- 建表 + 种子 ---------------- */
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS rooms (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, price INTEGER NOT NULL,
    area INTEGER DEFAULT 0, bed TEXT DEFAULT '', capacity INTEGER DEFAULT 2, floor TEXT DEFAULT '',
    stock INTEGER DEFAULT 0, rating REAL DEFAULT 4.8, img TEXT DEFAULT 'hotel1.jpg',
    tags TEXT DEFAULT '[]', desc TEXT DEFAULT '', amenities TEXT DEFAULT '[]', status TEXT DEFAULT '在售')`,
  `CREATE TABLE IF NOT EXISTS members (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, phone TEXT NOT NULL UNIQUE,
    level TEXT DEFAULT '普通', points INTEGER DEFAULT 0, joined TEXT DEFAULT '',
    total_spend INTEGER DEFAULT 0, orders_count INTEGER DEFAULT 0, password_hash TEXT DEFAULT NULL)`,
  `CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY, member TEXT NOT NULL, phone TEXT NOT NULL, room_id TEXT NOT NULL,
    room_name TEXT NOT NULL, check_in TEXT NOT NULL, check_out TEXT NOT NULL,
    nights INTEGER DEFAULT 1, guests INTEGER DEFAULT 1, amount INTEGER DEFAULT 0,
    discount INTEGER DEFAULT 0, status TEXT DEFAULT '待入住', created_at TEXT DEFAULT '', remark TEXT DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS coupons (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, type TEXT NOT NULL, value INTEGER DEFAULT 0,
    threshold INTEGER DEFAULT 0, total INTEGER DEFAULT 0, used INTEGER DEFAULT 0,
    valid_until TEXT DEFAULT '', status TEXT DEFAULT '进行中')`,
  `CREATE TABLE IF NOT EXISTS my_coupons (
    id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, coupon_id TEXT NOT NULL,
    code TEXT NOT NULL, claimed_at TEXT DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY, name TEXT NOT NULL, points INTEGER DEFAULT 0, stock INTEGER DEFAULT 0,
    sold INTEGER DEFAULT 0, img TEXT DEFAULT 'hotel1.jpg', status TEXT DEFAULT '上架')`,
  `CREATE TABLE IF NOT EXISTS redemptions (
    id INTEGER PRIMARY KEY AUTOINCREMENT, phone TEXT NOT NULL, product_id TEXT NOT NULL,
    product_name TEXT NOT NULL, points INTEGER DEFAULT 0, created_at TEXT DEFAULT '')`,
  `CREATE TABLE IF NOT EXISTS admins (
    id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL, created_at TEXT DEFAULT '')`,
  'CREATE INDEX IF NOT EXISTS idx_orders_phone ON orders(phone)',
  'CREATE INDEX IF NOT EXISTS idx_mycoupons_phone ON my_coupons(phone)',
  'CREATE UNIQUE INDEX IF NOT EXISTS idx_mycoupons_unique ON my_coupons(phone, coupon_id)'
]

async function chunkedBatch(env, statements, size = 20) {
  for (let i = 0; i < statements.length; i += size) {
    await env.DB.batch(statements.slice(i, i + size))
  }
}

export async function ensureSchema(env) {
  const stmts = SCHEMA.map((sql) => env.DB.prepare(sql))
  await chunkedBatch(env, stmts, 6)
}

export async function seedData(env, { force = false } = {}) {
  if (force) {
    const tables = ['rooms', 'members', 'orders', 'coupons', 'my_coupons', 'products', 'redemptions', 'admins']
    await chunkedBatch(env, tables.map((t) => env.DB.prepare(`DELETE FROM ${t}`)))
  } else if ((await count(env, 'rooms')) > 0) {
    return { seeded: false }
  }

  const st = []
  const push = (sql, ...args) => st.push(env.DB.prepare(sql).bind(...args))
  const IGNORE = 'INSERT OR IGNORE'

  for (const r of seed.rooms) {
    push(
      `${IGNORE} INTO rooms (id,name,type,price,area,bed,capacity,floor,stock,rating,img,tags,desc,amenities,status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      r.id, r.name, r.type, r.price, r.area, r.bed, r.capacity, r.floor, r.stock,
      r.rating, r.img, JSON.stringify(r.tags), r.desc, JSON.stringify(r.amenities), r.status
    )
  }
  for (const m of seed.members) {
    push(
      `${IGNORE} INTO members (id,name,phone,level,points,joined,total_spend,orders_count) VALUES (?,?,?,?,?,?,?,?)`,
      m.id, m.name, m.phone, m.level, m.points, m.joined, m.totalSpend, m.orders
    )
  }
  for (const o of seed.orders) {
    push(
      `${IGNORE} INTO orders (id,member,phone,room_id,room_name,check_in,check_out,nights,guests,amount,discount,status,created_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      o.id, o.member, o.phone, o.roomId, o.roomName, o.checkIn, o.checkOut, o.nights,
      o.guests, o.amount, o.discount || 0, o.status, o.createdAt
    )
  }
  for (const c of seed.coupons) {
    push(
      `${IGNORE} INTO coupons (id,name,type,value,threshold,total,used,valid_until,status) VALUES (?,?,?,?,?,?,?,?,?)`,
      c.id, c.name, c.type, c.value, c.threshold, c.total, c.used, c.validUntil, c.status
    )
  }
  for (const p of seed.products) {
    push(
      `${IGNORE} INTO products (id,name,points,stock,sold,img,status) VALUES (?,?,?,?,?,?,?)`,
      p.id, p.name, p.points, p.stock, p.sold, p.img, p.status
    )
  }
  for (const a of seed.admins) {
    push(
      `${IGNORE} INTO admins (username,password_hash,created_at) VALUES (?,?,?)`,
      a.username, await hashPassword(a.password), new Date().toISOString()
    )
  }

  await chunkedBatch(env, st, 20)
  return { seeded: true, rooms: seed.rooms.length, orders: seed.orders.length }
}

let readyPromise = null
export function ensureReady(env) {
  if (!readyPromise) {
    readyPromise = (async () => {
      await ensureSchema(env)
      await seedData(env)
    })().catch((e) => {
      readyPromise = null
      throw e
    })
  }
  return readyPromise
}

/* ---------------- 行映射 ---------------- */
function safeJson(s) {
  try {
    const v = JSON.parse(s || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

export const rowToRoom = (r) =>
  r && {
    id: r.id, name: r.name, type: r.type, price: r.price, area: r.area, bed: r.bed,
    capacity: r.capacity, floor: r.floor, stock: r.stock, rating: r.rating, img: r.img,
    tags: safeJson(r.tags), desc: r.desc, amenities: safeJson(r.amenities), status: r.status
  }

export const rowToMember = (m) =>
  m && {
    id: m.id, name: m.name, phone: m.phone, level: m.level, points: m.points,
    joined: m.joined, totalSpend: m.total_spend, orders: m.orders_count
  }

export const rowToOrder = (o) =>
  o && {
    id: o.id, member: o.member, phone: o.phone, roomId: o.room_id, roomName: o.room_name,
    checkIn: o.check_in, checkOut: o.check_out, nights: o.nights, guests: o.guests,
    amount: o.amount, discount: o.discount, status: o.status, createdAt: o.created_at,
    remark: o.remark
  }

export const rowToCoupon = (c) =>
  c && {
    id: c.id, name: c.name, type: c.type, value: c.value, threshold: c.threshold,
    total: c.total, used: c.used, validUntil: c.valid_until, status: c.status
  }

export const rowToProduct = (p) =>
  p && {
    id: p.id, name: p.name, points: p.points, stock: p.stock, sold: p.sold,
    img: p.img, status: p.status
  }
