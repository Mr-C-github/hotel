import express from 'express'
import crypto from 'node:crypto'
import {
  db,
  rowToRoom,
  rowToMember,
  rowToOrder,
  rowToCoupon,
  rowToProduct,
  rowToMyCoupon,
  seedDatabase
} from './db.js'
import {
  signToken,
  verifyPassword,
  requireAuth,
  requireAdmin,
  authOptional
} from './auth.js'

export const api = express.Router()

/* ---------------- 工具 ---------------- */
const wrap = (fn) => (req, res, next) => {
  try {
    const r = fn(req, res, next)
    if (r && typeof r.catch === 'function') r.catch(next)
  } catch (e) {
    next(e)
  }
}

class ApiError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

const today = () => new Date().toISOString().slice(0, 10)

function daysBetween(a, b) {
  if (!a || !b) return 0
  const t1 = new Date(a + 'T00:00:00').getTime()
  const t2 = new Date(b + 'T00:00:00').getTime()
  if (Number.isNaN(t1) || Number.isNaN(t2)) return 0
  return Math.round((t2 - t1) / 86400000)
}

function levelOf(points) {
  if (points >= 10000) return '钻石'
  if (points >= 5000) return '金卡'
  if (points >= 2000) return '银卡'
  return '普通'
}

function nowText() {
  return new Date().toLocaleString('zh-CN', { hour12: false })
}

function nextOrderNo() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const datePart = `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const prefix = 'H' + datePart
  const row = db.prepare('SELECT COUNT(*) AS c FROM orders WHERE id LIKE ?').get(prefix + '%')
  for (let i = 1; i <= 9999; i++) {
    const no = prefix + String(row.c + i).padStart(3, '0')
    const exists = db.prepare('SELECT 1 FROM orders WHERE id = ?').get(no)
    if (!exists) return no
  }
  return prefix + crypto.randomBytes(2).toString('hex').toUpperCase()
}

function getMember(phone) {
  return rowToMember(db.prepare('SELECT * FROM members WHERE phone = ?').get(phone))
}

function couponDetail(phone) {
  const rows = db
    .prepare(
      `SELECT mc.*, c.name, c.type, c.value, c.threshold, c.total, c.used, c.valid_until, c.status
       FROM my_coupons mc JOIN coupons c ON c.id = mc.coupon_id
       WHERE mc.phone = ? ORDER BY mc.id DESC`
    )
    .all(phone)
  return rows.map((r) => ({
    id: r.coupon_id,
    rowId: r.id,
    name: r.name,
    type: r.type,
    value: r.value,
    threshold: r.threshold,
    total: r.total,
    used: r.used,
    validUntil: r.valid_until,
    status: r.status,
    ownCode: r.code,
    claimedAt: r.claimed_at
  }))
}

function statsFor() {
  const orders = db.prepare('SELECT * FROM orders').all().map(rowToOrder)
  const valid = orders.filter((o) => o.status !== '已取消')
  const revenue = valid.reduce((s, o) => s + o.amount, 0)
  const occupied = orders.filter((o) => o.status === '已入住').length
  const totalRooms =
    db.prepare('SELECT COALESCE(SUM(stock),0) AS s FROM rooms').get().s + occupied
  return {
    revenue,
    orderCount: orders.length,
    memberCount: db.prepare('SELECT COUNT(*) AS c FROM members').get().c,
    occupancy: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    avgPrice: valid.length ? Math.round(revenue / valid.length) : 0,
    pending: orders.filter((o) => o.status === '待入住').length
  }
}

function trendFor() {
  const out = []
  const fmt = (d) => {
    const p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = fmt(d)
    const value = db
      .prepare("SELECT COALESCE(SUM(amount),0) AS s FROM orders WHERE check_in = ? AND status != '已取消'")
      .get(day).s
    out.push({ label: day.slice(5), value, date: day })
  }
  return out
}

function shareFor() {
  const rows = db
    .prepare(
      `SELECT room_name AS name, COUNT(*) AS value FROM orders
       WHERE status != '已取消' GROUP BY room_name ORDER BY value DESC LIMIT 5`
    )
    .all()
  return rows
}

/* ---------------- 健康检查 ---------------- */
api.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'hotel-backend',
    db: 'sqlite',
    rooms: db.prepare('SELECT COUNT(*) AS c FROM rooms').get().c,
    orders: db.prepare('SELECT COUNT(*) AS c FROM orders').get().c,
    time: new Date().toISOString()
  })
})

/* ---------------- 认证 ---------------- */
api.post(
  '/auth/code',
  wrap((req, res) => {
    const { phone } = req.body || {}
    if (!/^1\d{10}$/.test(String(phone || ''))) throw new ApiError('请输入正确的 11 位手机号')
    res.json({ ok: true, message: '验证码已发送', hint: '演示环境请输入任意 4 位数字' })
  })
)

api.post(
  '/auth/login',
  wrap((req, res) => {
    const { phone, code } = req.body || {}
    if (!/^1\d{10}$/.test(String(phone || ''))) throw new ApiError('请输入正确的 11 位手机号')
    if (!code || String(code).length < 4) throw new ApiError('请输入 4 位验证码（演示环境任意 4 位数字）')

    let member = getMember(phone)
    if (!member) {
      const c = db.prepare('SELECT COUNT(*) AS c FROM members').get().c
      const id = 'M' + String(c + 1).padStart(3, '0')
      db.prepare(
        `INSERT INTO members (id,name,phone,level,points,joined,total_spend,orders_count)
         VALUES (?,?,?,?,?,?,?,?)`
      ).run(id, '新会员' + String(phone).slice(-4), phone, '普通', 100, today(), 0, 0)
      member = getMember(phone)
    }

    res.json({ token: signToken({ sub: phone, role: 'member' }), member })
  })
)

api.post(
  '/auth/admin',
  wrap((req, res) => {
    const { username, password } = req.body || {}
    const admin = db.prepare('SELECT * FROM admins WHERE username = ?').get(String(username || ''))
    if (!admin || !verifyPassword(password, admin.password_hash)) {
      throw new ApiError('用户名或密码错误', 401)
    }
    res.json({
      token: signToken({ sub: admin.username, role: 'admin' }),
      admin: { username: admin.username }
    })
  })
)

api.get(
  '/me',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role === 'admin') {
      return res.json({ admin: { username: req.auth.sub }, role: 'admin' })
    }
    const member = getMember(req.auth.sub)
    if (!member) throw new ApiError('会员不存在', 404)
    res.json({ member, role: 'member', myCoupons: couponDetail(req.auth.sub) })
  })
)

api.patch(
  '/me',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role === 'admin') throw new ApiError('管理员账号不支持修改昵称')
    const name = String((req.body || {}).name || '').trim()
    if (!name) throw new ApiError('昵称不能为空')
    if (name.length > 12) throw new ApiError('昵称最多 12 个字符')
    db.prepare('UPDATE members SET name = ? WHERE phone = ?').run(name, req.auth.sub)
    res.json({ member: getMember(req.auth.sub) })
  })
)

/* ---------------- 引导数据 ---------------- */
api.get(
  '/bootstrap',
  authOptional,
  wrap((req, res) => {
    const rooms = db.prepare('SELECT * FROM rooms ORDER BY id').all().map(rowToRoom)
    const coupons = db.prepare('SELECT * FROM coupons ORDER BY id').all().map(rowToCoupon)
    const products = db.prepare('SELECT * FROM products ORDER BY id').all().map(rowToProduct)

    const payload = {
      mode: 'server',
      rooms,
      coupons,
      products,
      me: null,
      admin: null,
      myCoupons: [],
      orders: [],
      members: [],
      redemptions: [],
      stats: null,
      trend: [],
      share: []
    }

    if (req.auth && req.auth.role === 'member') {
      payload.me = getMember(req.auth.sub)
      payload.myCoupons = couponDetail(req.auth.sub)
      payload.orders = db
        .prepare('SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC, id DESC')
        .all(req.auth.sub)
        .map(rowToOrder)
      payload.redemptions = db
        .prepare('SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC')
        .all(req.auth.sub)
    }

    if (req.auth && req.auth.role === 'admin') {
      payload.admin = { username: req.auth.sub }
      payload.orders = db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all().map(rowToOrder)
      payload.members = db.prepare('SELECT * FROM members ORDER BY id').all().map(rowToMember)
      payload.stats = statsFor()
      payload.trend = trendFor()
      payload.share = shareFor()
    }

    res.json(payload)
  })
)

/* ---------------- 房型 ---------------- */
api.get('/rooms', (req, res) => {
  res.json(db.prepare('SELECT * FROM rooms ORDER BY id').all().map(rowToRoom))
})

api.get(
  '/rooms/:id',
  wrap((req, res) => {
    const room = rowToRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id))
    if (!room) throw new ApiError('房型不存在', 404)
    res.json(room)
  })
)

api.post(
  '/rooms',
  requireAdmin,
  wrap((req, res) => {
    const b = req.body || {}
    if (!b.name) throw new ApiError('请填写房型名称')
    const c = db.prepare('SELECT COUNT(*) AS c FROM rooms').get().c
    let id = 'R' + String(c + 1).padStart(3, '0')
    while (db.prepare('SELECT 1 FROM rooms WHERE id = ?').get(id)) {
      id = 'R' + String(Number(id.slice(1)) + 1).padStart(3, '0')
    }
    db.prepare(
      `INSERT INTO rooms (id,name,type,price,area,bed,capacity,floor,stock,rating,img,tags,desc,amenities,status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
    ).run(
      id,
      b.name,
      b.type || '大床房',
      Number(b.price) || 0,
      Number(b.area) || 0,
      b.bed || '',
      Number(b.capacity) || 2,
      b.floor || '',
      Number(b.stock) || 0,
      Number(b.rating) || 4.8,
      b.img || 'hotel1.jpg',
      JSON.stringify(b.tags || []),
      b.desc || '',
      JSON.stringify(b.amenities || []),
      b.status || '在售'
    )
    res.status(201).json(rowToRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(id)))
  })
)

api.patch(
  '/rooms/:id',
  requireAdmin,
  wrap((req, res) => {
    const room = db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id)
    if (!room) throw new ApiError('房型不存在', 404)
    const b = req.body || {}
    const merged = { ...roomToRoomInput(room), ...b }
    db.prepare(
      `UPDATE rooms SET name=?, type=?, price=?, area=?, bed=?, capacity=?, floor=?, stock=?,
       rating=?, img=?, tags=?, desc=?, amenities=?, status=? WHERE id=?`
    ).run(
      merged.name,
      merged.type,
      Number(merged.price) || 0,
      Number(merged.area) || 0,
      merged.bed || '',
      Number(merged.capacity) || 2,
      merged.floor || '',
      Number(merged.stock) || 0,
      Number(merged.rating) || 4.8,
      merged.img || 'hotel1.jpg',
      JSON.stringify(Array.isArray(merged.tags) ? merged.tags : []),
      merged.desc || '',
      JSON.stringify(Array.isArray(merged.amenities) ? merged.amenities : []),
      merged.status || '在售',
      req.params.id
    )
    res.json(rowToRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(req.params.id)))
  })
)

function roomToRoomInput(r) {
  return { ...rowToRoom(r) }
}

api.delete(
  '/rooms/:id',
  requireAdmin,
  wrap((req, res) => {
    const info = db.prepare('DELETE FROM rooms WHERE id = ?').run(req.params.id)
    if (!info.changes) throw new ApiError('房型不存在', 404)
    res.json({ ok: true })
  })
)

/* ---------------- 订单 ---------------- */
api.get(
  '/orders',
  requireAuth,
  wrap((req, res) => {
    const rows =
      req.auth.role === 'admin'
        ? db.prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC').all()
        : db
            .prepare('SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC, id DESC')
            .all(req.auth.sub)
    res.json(rows.map(rowToOrder))
  })
)

api.post(
  '/orders',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role !== 'member') throw new ApiError('管理员账号不能下单')
    const b = req.body || {}
    const phone = req.auth.sub
    const member = getMember(phone)
    if (!member) throw new ApiError('会员不存在', 404)

    const roomRow = db.prepare('SELECT * FROM rooms WHERE id = ?').get(String(b.roomId || ''))
    if (!roomRow) throw new ApiError('房型不存在', 404)
    const room = rowToRoom(roomRow)
    if (room.status !== '在售') throw new ApiError('该房型暂不可预订')
    if (room.stock <= 0) throw new ApiError('该房型已满房')

    const checkIn = String(b.checkIn || '')
    const checkOut = String(b.checkOut || '')
    if (!checkIn || !checkOut) throw new ApiError('请选择入住与离店日期')
    const nights = daysBetween(checkIn, checkOut)
    if (nights <= 0) throw new ApiError('离店日期必须晚于入住日期')
    if (checkIn < today()) throw new ApiError('入住日期不能早于今天')

    const guests = Math.max(1, Number(b.guests) || 1)
    if (guests > room.capacity) throw new ApiError(`该房型最多入住 ${room.capacity} 人`)

    let amount = room.price * nights
    let discount = 0
    if (b.couponId) {
      const owned = db
        .prepare('SELECT * FROM my_coupons WHERE phone = ? AND coupon_id = ?')
        .get(phone, b.couponId)
      if (!owned) throw new ApiError('优惠券不存在或已使用')
      const coupon = rowToCoupon(db.prepare('SELECT * FROM coupons WHERE id = ?').get(b.couponId))
      if (!coupon || coupon.status !== '进行中') throw new ApiError('优惠券已失效')
      if (coupon.type === '满减') {
        if (amount < coupon.threshold) throw new ApiError(`该券需满 ¥${coupon.threshold} 可用`)
        discount = coupon.value
      } else if (coupon.type === '折扣') {
        discount = Math.round(amount * (coupon.value / 100))
      }
      amount = Math.max(0, amount - discount)
      db.prepare('DELETE FROM my_coupons WHERE id = ?').run(owned.id)
      db.prepare('UPDATE coupons SET used = used + 1 WHERE id = ?').run(coupon.id)
    }

    const id = nextOrderNo()
    const contactName = String(b.contactName || member.name || '散客')
    const tx = db.transaction(() => {
      db.prepare('UPDATE rooms SET stock = stock - 1 WHERE id = ?').run(room.id)
      db.prepare(
        `INSERT INTO orders (id,member,phone,room_id,room_name,check_in,check_out,nights,guests,amount,discount,status,created_at,remark)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).run(
        id,
        contactName,
        phone,
        room.id,
        room.name,
        checkIn,
        checkOut,
        nights,
        guests,
        amount,
        discount,
        '待入住',
        nowText(),
        String(b.remark || '')
      )
      const points = member.points + Math.floor(amount / 10)
      db.prepare(
        `UPDATE members SET orders_count = orders_count + 1, total_spend = total_spend + ?,
         points = ?, level = ? WHERE phone = ?`
      ).run(amount, points, levelOf(points), phone)
    })
    tx()

    res.status(201).json({
      order: rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(id)),
      member: getMember(phone),
      room: rowToRoom(db.prepare('SELECT * FROM rooms WHERE id = ?').get(room.id))
    })
  })
)

function loadOrderForActor(req, id) {
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(id)
  if (!order) throw new ApiError('订单不存在', 404)
  if (req.auth.role !== 'admin' && order.phone !== req.auth.sub) {
    throw new ApiError('无权操作该订单', 403)
  }
  return order
}

api.post(
  '/orders/:id/cancel',
  requireAuth,
  wrap((req, res) => {
    const order = loadOrderForActor(req, req.params.id)
    if (order.status !== '待入住') throw new ApiError('当前状态不可取消')
    const tx = db.transaction(() => {
      db.prepare("UPDATE orders SET status = '已取消' WHERE id = ?").run(order.id)
      db.prepare('UPDATE rooms SET stock = stock + 1 WHERE id = ?').run(order.room_id)
    })
    tx()
    res.json(rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)))
  })
)

api.post(
  '/orders/:id/checkin',
  requireAdmin,
  wrap((req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)
    if (!order) throw new ApiError('订单不存在', 404)
    if (order.status !== '待入住') throw new ApiError('仅待入住订单可办理入住')
    db.prepare("UPDATE orders SET status = '已入住' WHERE id = ?").run(order.id)
    res.json(rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)))
  })
)

api.post(
  '/orders/:id/checkout',
  requireAdmin,
  wrap((req, res) => {
    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(req.params.id)
    if (!order) throw new ApiError('订单不存在', 404)
    if (order.status !== '已入住') throw new ApiError('仅已入住订单可办理退房')
    const tx = db.transaction(() => {
      db.prepare("UPDATE orders SET status = '已完成' WHERE id = ?").run(order.id)
      db.prepare('UPDATE rooms SET stock = stock + 1 WHERE id = ?').run(order.room_id)
    })
    tx()
    res.json(rowToOrder(db.prepare('SELECT * FROM orders WHERE id = ?').get(order.id)))
  })
)

/* ---------------- 优惠券 ---------------- */
api.get('/coupons', (req, res) => {
  res.json(db.prepare('SELECT * FROM coupons ORDER BY id').all().map(rowToCoupon))
})

api.get(
  '/my-coupons',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role !== 'member') return res.json([])
    res.json(couponDetail(req.auth.sub))
  })
)

api.post(
  '/coupons/:id/claim',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role !== 'member') throw new ApiError('管理员账号不能领取优惠券')
    const phone = req.auth.sub
    const coupon = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.params.id)
    if (!coupon) throw new ApiError('优惠券不存在', 404)
    if (coupon.status !== '进行中') throw new ApiError('该优惠券已结束')
    if (coupon.used >= coupon.total) throw new ApiError('该优惠券已被领完')
    const owned = db
      .prepare('SELECT 1 FROM my_coupons WHERE phone = ? AND coupon_id = ?')
      .get(phone, coupon.id)
    if (owned) throw new ApiError('该优惠券已领取')

    const code = 'CP' + crypto.randomBytes(4).toString('hex').toUpperCase()
    const tx = db.transaction(() => {
      db.prepare('INSERT INTO my_coupons (phone,coupon_id,code,claimed_at) VALUES (?,?,?,?)').run(
        phone,
        coupon.id,
        code,
        nowText()
      )
      db.prepare('UPDATE coupons SET used = used + 1 WHERE id = ?').run(coupon.id)
    })
    tx()
    res.status(201).json(couponDetail(phone))
  })
)

/* ---------------- 积分商城 ---------------- */
api.get('/products', (req, res) => {
  res.json(db.prepare('SELECT * FROM products ORDER BY id').all().map(rowToProduct))
})

api.get(
  '/redemptions',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role !== 'member') return res.json([])
    res.json(db.prepare('SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC').all(req.auth.sub))
  })
)

api.post(
  '/products/:id/redeem',
  requireAuth,
  wrap((req, res) => {
    if (req.auth.role !== 'member') throw new ApiError('管理员账号不能兑换商品')
    const phone = req.auth.sub
    const member = getMember(phone)
    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id)
    if (!product) throw new ApiError('商品不存在', 404)
    if (product.status !== '上架') throw new ApiError('该商品已下架')
    if (product.stock <= 0) throw new ApiError('商品库存不足')
    if (member.points < product.points) {
      throw new ApiError(`积分不足，还差 ${product.points - member.points} 积分`)
    }

    const points = member.points - product.points
    const tx = db.transaction(() => {
      db.prepare('UPDATE members SET points = ?, level = ? WHERE phone = ?').run(
        points,
        levelOf(points),
        phone
      )
      db.prepare('UPDATE products SET stock = stock - 1, sold = sold + 1 WHERE id = ?').run(product.id)
      db.prepare(
        'INSERT INTO redemptions (phone,product_id,product_name,points,created_at) VALUES (?,?,?,?,?)'
      ).run(phone, product.id, product.name, product.points, nowText())
    })
    tx()

    res.status(201).json({
      member: getMember(phone),
      product: rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(product.id)),
      redemptions: db.prepare('SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC').all(phone)
    })
  })
)

/* ---------------- 会员（后台） ---------------- */
api.get(
  '/members',
  requireAdmin,
  wrap((req, res) => {
    res.json(db.prepare('SELECT * FROM members ORDER BY id').all().map(rowToMember))
  })
)

api.patch(
  '/members/:id',
  requireAdmin,
  wrap((req, res) => {
    const row = db.prepare('SELECT * FROM members WHERE id = ?').get(req.params.id)
    if (!row) throw new ApiError('会员不存在', 404)
    const b = req.body || {}
    const points = b.points === undefined ? row.points : Number(b.points) || 0
    db.prepare(
      'UPDATE members SET name=?, phone=?, level=?, points=?, total_spend=? WHERE id=?'
    ).run(
      b.name ?? row.name,
      b.phone ?? row.phone,
      b.level ?? levelOf(points),
      points,
      b.totalSpend === undefined ? row.total_spend : Number(b.totalSpend) || 0,
      row.id
    )
    res.json(rowToMember(db.prepare('SELECT * FROM members WHERE id = ?').get(row.id)))
  })
)

/* ---------------- 看板 / 统计 ---------------- */
api.get('/stats', requireAdmin, (req, res) => {
  res.json({ stats: statsFor(), trend: trendFor(), share: shareFor() })
})

/* ---------------- 重置演示数据 ---------------- */
api.post(
  '/admin/reset',
  requireAdmin,
  wrap((req, res) => {
    const result = seedDatabase({ force: true })
    res.json({ ok: true, ...result })
  })
)

/* ---------------- 商品（后台） ---------------- */
api.patch(
  '/products/:id',
  requireAdmin,
  wrap((req, res) => {
    const row = db.prepare('SELECT * FROM products WHERE id = ?').get(req.params.id)
    if (!row) throw new ApiError('商品不存在', 404)
    const b = req.body || {}
    db.prepare('UPDATE products SET name=?, points=?, stock=?, status=?, img=? WHERE id=?').run(
      b.name ?? row.name,
      Number(b.points ?? row.points) || 0,
      Number(b.stock ?? row.stock) || 0,
      b.status ?? row.status,
      b.img ?? row.img,
      row.id
    )
    res.json(rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(row.id)))
  })
)

api.post(
  '/products',
  requireAdmin,
  wrap((req, res) => {
    const b = req.body || {}
    if (!b.name) throw new ApiError('请填写商品名称')
    const c = db.prepare('SELECT COUNT(*) AS c FROM products').get().c
    let id = 'P' + String(c + 1).padStart(3, '0')
    while (db.prepare('SELECT 1 FROM products WHERE id = ?').get(id)) {
      id = 'P' + String(Number(id.slice(1)) + 1).padStart(3, '0')
    }
    db.prepare('INSERT INTO products (id,name,points,stock,sold,img,status) VALUES (?,?,?,?,?,?,?)').run(
      id,
      b.name,
      Number(b.points) || 0,
      Number(b.stock) || 0,
      0,
      b.img || 'hotel1.jpg',
      b.status || '上架'
    )
    res.status(201).json(rowToProduct(db.prepare('SELECT * FROM products WHERE id = ?').get(id)))
  })
)

/* ---------------- 优惠券（后台） ---------------- */
api.post(
  '/coupons',
  requireAdmin,
  wrap((req, res) => {
    const b = req.body || {}
    if (!b.name) throw new ApiError('请填写优惠券名称')
    const c = db.prepare('SELECT COUNT(*) AS c FROM coupons').get().c
    let id = 'C' + String(c + 1).padStart(3, '0')
    while (db.prepare('SELECT 1 FROM coupons WHERE id = ?').get(id)) {
      id = 'C' + String(Number(id.slice(1)) + 1).padStart(3, '0')
    }
    db.prepare(
      'INSERT INTO coupons (id,name,type,value,threshold,total,used,valid_until,status) VALUES (?,?,?,?,?,?,?,?,?)'
    ).run(
      id,
      b.name,
      b.type || '满减',
      Number(b.value) || 0,
      Number(b.threshold) || 0,
      Number(b.total) || 0,
      0,
      b.validUntil || today(),
      b.status || '进行中'
    )
    res.status(201).json(rowToCoupon(db.prepare('SELECT * FROM coupons WHERE id = ?').get(id)))
  })
)

api.patch(
  '/coupons/:id',
  requireAdmin,
  wrap((req, res) => {
    const row = db.prepare('SELECT * FROM coupons WHERE id = ?').get(req.params.id)
    if (!row) throw new ApiError('优惠券不存在', 404)
    const b = req.body || {}
    db.prepare(
      'UPDATE coupons SET name=?, type=?, value=?, threshold=?, total=?, valid_until=?, status=? WHERE id=?'
    ).run(
      b.name ?? row.name,
      b.type ?? row.type,
      Number(b.value ?? row.value) || 0,
      Number(b.threshold ?? row.threshold) || 0,
      Number(b.total ?? row.total) || 0,
      b.validUntil ?? row.valid_until,
      b.status ?? row.status,
      row.id
    )
    res.json(rowToCoupon(db.prepare('SELECT * FROM coupons WHERE id = ?').get(row.id)))
  })
)

/* ---------------- 404 ---------------- */
api.use((req, res) => {
  res.status(404).json({ error: `接口不存在: ${req.method} ${req.originalUrl}` })
})
