// 全部 REST 接口（Cloudflare Workers + D1 版本）
import { q, rowToRoom, rowToMember, rowToOrder, rowToCoupon, rowToProduct, seedData } from './db.js'
import { signToken, verifyPassword, secretOf } from './auth.js'

export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}

/* ---------------- 工具 ---------------- */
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

function randHex(bytes) {
  return [...crypto.getRandomValues(new Uint8Array(bytes))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase()
}

async function nextOrderNo(env) {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const prefix = `H${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const row = await q.first(env, 'SELECT COUNT(*) AS c FROM orders WHERE id LIKE ?', prefix + '%')
  const base = (row && row.c) || 0
  for (let i = 1; i <= 200; i++) {
    const no = prefix + String(base + i).padStart(3, '0')
    const exists = await q.first(env, 'SELECT 1 AS x FROM orders WHERE id = ?', no)
    if (!exists) return no
  }
  return prefix + randHex(2)
}

async function getMember(env, phone) {
  return rowToMember(await q.first(env, 'SELECT * FROM members WHERE phone = ?', phone))
}

async function couponDetail(env, phone) {
  const rows = await q.all(
    env,
    `SELECT mc.*, c.name, c.type, c.value, c.threshold, c.total, c.used, c.valid_until, c.status
     FROM my_coupons mc JOIN coupons c ON c.id = mc.coupon_id
     WHERE mc.phone = ? ORDER BY mc.id DESC`,
    phone
  )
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

async function statsFor(env) {
  const orders = (await q.all(env, 'SELECT * FROM orders')).map(rowToOrder)
  const valid = orders.filter((o) => o.status !== '已取消')
  const revenue = valid.reduce((s, o) => s + o.amount, 0)
  const occupied = orders.filter((o) => o.status === '已入住').length
  const stockRow = await q.first(env, 'SELECT COALESCE(SUM(stock),0) AS s FROM rooms')
  const totalRooms = ((stockRow && stockRow.s) || 0) + occupied
  const memberRow = await q.first(env, 'SELECT COUNT(*) AS c FROM members')
  return {
    revenue,
    orderCount: orders.length,
    memberCount: (memberRow && memberRow.c) || 0,
    occupancy: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    avgPrice: valid.length ? Math.round(revenue / valid.length) : 0,
    pending: orders.filter((o) => o.status === '待入住').length
  }
}

async function trendFor(env) {
  const out = []
  const fmt = (d) => {
    const p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = fmt(d)
    const row = await q.first(
      env,
      "SELECT COALESCE(SUM(amount),0) AS s FROM orders WHERE check_in = ? AND status != '已取消'",
      day
    )
    out.push({ label: day.slice(5), value: (row && row.s) || 0, date: day })
  }
  return out
}

async function shareFor(env) {
  return q.all(
    env,
    `SELECT room_name AS name, COUNT(*) AS value FROM orders
     WHERE status != '已取消' GROUP BY room_name ORDER BY value DESC LIMIT 5`
  )
}

function parseDate(v) {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : ''
}

/* ---------------- 路由表 ---------------- */
export const routes = []
const route = (method, path, handler, auth = 'none', status = 200) =>
  routes.push({ method, path, handler, auth, status })

/* 健康检查 */
route('GET', '/health', async ({ env }) => {
  const rooms = await q.first(env, 'SELECT COUNT(*) AS c FROM rooms')
  const orders = await q.first(env, 'SELECT COUNT(*) AS c FROM orders')
  return {
    ok: true,
    service: 'hotel-api-worker',
    runtime: 'cloudflare-workers',
    db: 'd1',
    rooms: (rooms && rooms.c) || 0,
    orders: (orders && orders.c) || 0,
    secretSource: secretOf(env).source,
    time: new Date().toISOString()
  }
})

/* 认证 */
route('POST', '/auth/code', async ({ body }) => {
  const phone = String((body && body.phone) || '')
  if (!/^1\d{10}$/.test(phone)) throw new HttpError('请输入正确的 11 位手机号')
  return { ok: true, message: '验证码已发送', hint: '演示环境请输入任意 4 位数字' }
})

route('POST', '/auth/login', async ({ env, body }) => {
  const phone = String((body && body.phone) || '')
  const code = body && body.code
  if (!/^1\d{10}$/.test(phone)) throw new HttpError('请输入正确的 11 位手机号')
  if (!code || String(code).length < 4) {
    throw new HttpError('请输入 4 位验证码（演示环境任意 4 位数字）')
  }

  let member = await getMember(env, phone)
  if (!member) {
    const c = await q.first(env, 'SELECT COUNT(*) AS c FROM members')
    const id = 'M' + String(((c && c.c) || 0) + 1).padStart(3, '0')
    await q.run(
      env,
      `INSERT INTO members (id,name,phone,level,points,joined,total_spend,orders_count)
       VALUES (?,?,?,?,?,?,?,?)`,
      id, '新会员' + phone.slice(-4), phone, '普通', 100, today(), 0, 0
    )
    member = await getMember(env, phone)
  }

  return {
    token: await signToken({ sub: phone, role: 'member' }, secretOf(env).value),
    member
  }
})

route('POST', '/auth/admin', async ({ env, body }) => {
  const username = String((body && body.username) || '')
  const password = body && body.password
  const admin = await q.first(env, 'SELECT * FROM admins WHERE username = ?', username)
  if (!admin || !(await verifyPassword(password, admin.password_hash))) {
    throw new HttpError('用户名或密码错误', 401)
  }
  return {
    token: await signToken({ sub: admin.username, role: 'admin' }, secretOf(env).value),
    admin: { username: admin.username }
  }
})

route(
  'GET',
  '/me',
  async ({ env, auth }) => {
    if (auth.role === 'admin') return { admin: { username: auth.sub }, role: 'admin' }
    const member = await getMember(env, auth.sub)
    if (!member) throw new HttpError('会员不存在', 404)
    return { member, role: 'member', myCoupons: await couponDetail(env, auth.sub) }
  },
  'any'
)

route(
  'PATCH',
  '/me',
  async ({ env, auth, body }) => {
    if (auth.role === 'admin') throw new HttpError('管理员账号不支持修改昵称')
    const name = String((body && body.name) || '').trim()
    if (!name) throw new HttpError('昵称不能为空')
    if (name.length > 12) throw new HttpError('昵称最多 12 个字符')
    await q.run(env, 'UPDATE members SET name = ? WHERE phone = ?', name, auth.sub)
    return { member: await getMember(env, auth.sub) }
  },
  'any'
)

/* 引导数据 */
route(
  'GET',
  '/bootstrap',
  async ({ env, auth }) => {
    const payload = {
      mode: 'server',
      rooms: (await q.all(env, 'SELECT * FROM rooms ORDER BY id')).map(rowToRoom),
      coupons: (await q.all(env, 'SELECT * FROM coupons ORDER BY id')).map(rowToCoupon),
      products: (await q.all(env, 'SELECT * FROM products ORDER BY id')).map(rowToProduct),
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

    if (auth && auth.role === 'member') {
      payload.me = await getMember(env, auth.sub)
      payload.myCoupons = await couponDetail(env, auth.sub)
      payload.orders = (
        await q.all(
          env,
          'SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC, id DESC',
          auth.sub
        )
      ).map(rowToOrder)
      payload.redemptions = await q.all(
        env,
        'SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC',
        auth.sub
      )
    }

    if (auth && auth.role === 'admin') {
      payload.admin = { username: auth.sub }
      payload.orders = (
        await q.all(env, 'SELECT * FROM orders ORDER BY created_at DESC, id DESC')
      ).map(rowToOrder)
      payload.members = (
        await q.all(env, 'SELECT * FROM members ORDER BY id')
      ).map(rowToMember)
      payload.stats = await statsFor(env)
      payload.trend = await trendFor(env)
      payload.share = await shareFor(env)
    }

    return payload
  },
  'optional'
)

/* 房型 */
route('GET', '/rooms', async ({ env }) =>
  (await q.all(env, 'SELECT * FROM rooms ORDER BY id')).map(rowToRoom)
)

route('GET', '/rooms/:id', async ({ env, params }) => {
  const room = rowToRoom(await q.first(env, 'SELECT * FROM rooms WHERE id = ?', params.id))
  if (!room) throw new HttpError('房型不存在', 404)
  return room
})

route(
  'POST',
  '/rooms',
  async ({ env, body }) => {
    const b = body || {}
    if (!b.name) throw new HttpError('请填写房型名称')
    const c = await q.first(env, 'SELECT COUNT(*) AS c FROM rooms')
    let seq = ((c && c.c) || 0) + 1
    let id = 'R' + String(seq).padStart(3, '0')
    while (await q.first(env, 'SELECT 1 AS x FROM rooms WHERE id = ?', id)) {
      seq += 1
      id = 'R' + String(seq).padStart(3, '0')
    }
    await q.run(
      env,
      `INSERT INTO rooms (id,name,type,price,area,bed,capacity,floor,stock,rating,img,tags,desc,amenities,status)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      id, b.name, b.type || '大床房', Number(b.price) || 0, Number(b.area) || 0, b.bed || '',
      Number(b.capacity) || 2, b.floor || '', Number(b.stock) || 0, Number(b.rating) || 4.8,
      b.img || 'hotel1.jpg', JSON.stringify(b.tags || []), b.desc || '',
      JSON.stringify(b.amenities || []), b.status || '在售'
    )
    return rowToRoom(await q.first(env, 'SELECT * FROM rooms WHERE id = ?', id))
  },
  'admin',
  201
)

route(
  'PATCH',
  '/rooms/:id',
  async ({ env, params, body }) => {
    const current = await q.first(env, 'SELECT * FROM rooms WHERE id = ?', params.id)
    if (!current) throw new HttpError('房型不存在', 404)
    const base = rowToRoom(current)
    const b = body || {}
    const m = { ...base, ...b }
    await q.run(
      env,
      `UPDATE rooms SET name=?, type=?, price=?, area=?, bed=?, capacity=?, floor=?, stock=?,
       rating=?, img=?, tags=?, desc=?, amenities=?, status=? WHERE id=?`,
      m.name, m.type, Number(m.price) || 0, Number(m.area) || 0, m.bed || '',
      Number(m.capacity) || 2, m.floor || '', Number(m.stock) || 0, Number(m.rating) || 4.8,
      m.img || 'hotel1.jpg',
      JSON.stringify(Array.isArray(m.tags) ? m.tags : []),
      m.desc || '',
      JSON.stringify(Array.isArray(m.amenities) ? m.amenities : []),
      m.status || '在售',
      params.id
    )
    return rowToRoom(await q.first(env, 'SELECT * FROM rooms WHERE id = ?', params.id))
  },
  'admin'
)

route(
  'DELETE',
  '/rooms/:id',
  async ({ env, params }) => {
    const info = await q.run(env, 'DELETE FROM rooms WHERE id = ?', params.id)
    if (!info || !info.success) throw new HttpError('删除失败', 500)
    const changes = (info.meta && info.meta.changes) || 0
    if (!changes) throw new HttpError('房型不存在', 404)
    return { ok: true }
  },
  'admin'
)

/* 订单 */
route(
  'GET',
  '/orders',
  async ({ env, auth }) => {
    const rows =
      auth.role === 'admin'
        ? await q.all(env, 'SELECT * FROM orders ORDER BY created_at DESC, id DESC')
        : await q.all(
            env,
            'SELECT * FROM orders WHERE phone = ? ORDER BY created_at DESC, id DESC',
            auth.sub
          )
    return rows.map(rowToOrder)
  },
  'any'
)

route(
  'POST',
  '/orders',
  async ({ env, auth, body }) => {
    if (auth.role !== 'member') throw new HttpError('管理员账号不能下单')
    const phone = auth.sub
    const member = await getMember(env, phone)
    if (!member) throw new HttpError('会员不存在', 404)

    const b = body || {}
    const roomRow = await q.first(env, 'SELECT * FROM rooms WHERE id = ?', String(b.roomId || ''))
    if (!roomRow) throw new HttpError('房型不存在', 404)
    const room = rowToRoom(roomRow)
    if (room.status !== '在售') throw new HttpError('该房型暂不可预订')
    if (room.stock <= 0) throw new HttpError('该房型已满房')

    const checkIn = parseDate(b.checkIn)
    const checkOut = parseDate(b.checkOut)
    if (!checkIn || !checkOut) throw new HttpError('请选择入住与离店日期')
    const nights = daysBetween(checkIn, checkOut)
    if (nights <= 0) throw new HttpError('离店日期必须晚于入住日期')
    if (checkIn < today()) throw new HttpError('入住日期不能早于今天')

    const guests = Math.max(1, Number(b.guests) || 1)
    if (guests > room.capacity) throw new HttpError(`该房型最多入住 ${room.capacity} 人`)

    let amount = room.price * nights
    let discount = 0
    const stmts = []

    if (b.couponId) {
      const owned = await q.first(
        env,
        'SELECT * FROM my_coupons WHERE phone = ? AND coupon_id = ?',
        phone,
        b.couponId
      )
      if (!owned) throw new HttpError('优惠券不存在或已使用')
      const coupon = rowToCoupon(
        await q.first(env, 'SELECT * FROM coupons WHERE id = ?', b.couponId)
      )
      if (!coupon || coupon.status !== '进行中') throw new HttpError('优惠券已失效')
      if (coupon.type === '满减') {
        if (amount < coupon.threshold) {
          throw new HttpError(`该券需满 ¥${coupon.threshold} 可用`)
        }
        discount = coupon.value
      } else if (coupon.type === '折扣') {
        discount = Math.round(amount * (coupon.value / 100))
      }
      amount = Math.max(0, amount - discount)
      stmts.push(env.DB.prepare('DELETE FROM my_coupons WHERE id = ?').bind(owned.id))
      stmts.push(
        env.DB.prepare('UPDATE coupons SET used = used + 1 WHERE id = ?').bind(coupon.id)
      )
    }

    const id = await nextOrderNo(env)
    const contactName = String(b.contactName || member.name || '散客')
    const points = member.points + Math.floor(amount / 10)

    stmts.push(
      env.DB.prepare('UPDATE rooms SET stock = stock - 1 WHERE id = ?').bind(room.id),
      env.DB.prepare(
        `INSERT INTO orders (id,member,phone,room_id,room_name,check_in,check_out,nights,guests,amount,discount,status,created_at,remark)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).bind(
        id, contactName, phone, room.id, room.name, checkIn, checkOut, nights, guests,
        amount, discount, '待入住', nowText(), String(b.remark || '')
      ),
      env.DB.prepare(
        `UPDATE members SET orders_count = orders_count + 1, total_spend = total_spend + ?,
         points = ?, level = ? WHERE phone = ?`
      ).bind(amount, points, levelOf(points), phone)
    )

    await env.DB.batch(stmts)

    return {
      order: rowToOrder(await q.first(env, 'SELECT * FROM orders WHERE id = ?', id)),
      member: await getMember(env, phone),
      room: rowToRoom(await q.first(env, 'SELECT * FROM rooms WHERE id = ?', room.id))
    }
  },
  'any',
  201
)

async function loadOrderForActor(env, auth, id) {
  const order = await q.first(env, 'SELECT * FROM orders WHERE id = ?', id)
  if (!order) throw new HttpError('订单不存在', 404)
  if (auth.role !== 'admin' && order.phone !== auth.sub) throw new HttpError('无权操作该订单', 403)
  return order
}

route(
  'POST',
  '/orders/:id/cancel',
  async ({ env, auth, params }) => {
    const order = await loadOrderForActor(env, auth, params.id)
    if (order.status !== '待入住') throw new HttpError('当前状态不可取消')
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status = '已取消' WHERE id = ?").bind(order.id),
      env.DB.prepare('UPDATE rooms SET stock = stock + 1 WHERE id = ?').bind(order.room_id)
    ])
    return rowToOrder(await q.first(env, 'SELECT * FROM orders WHERE id = ?', order.id))
  },
  'any'
)

route(
  'POST',
  '/orders/:id/checkin',
  async ({ env, params }) => {
    const order = await q.first(env, 'SELECT * FROM orders WHERE id = ?', params.id)
    if (!order) throw new HttpError('订单不存在', 404)
    if (order.status !== '待入住') throw new HttpError('仅待入住订单可办理入住')
    await q.run(env, "UPDATE orders SET status = '已入住' WHERE id = ?", order.id)
    return rowToOrder(await q.first(env, 'SELECT * FROM orders WHERE id = ?', order.id))
  },
  'admin'
)

route(
  'POST',
  '/orders/:id/checkout',
  async ({ env, params }) => {
    const order = await q.first(env, 'SELECT * FROM orders WHERE id = ?', params.id)
    if (!order) throw new HttpError('订单不存在', 404)
    if (order.status !== '已入住') throw new HttpError('仅已入住订单可办理退房')
    await env.DB.batch([
      env.DB.prepare("UPDATE orders SET status = '已完成' WHERE id = ?").bind(order.id),
      env.DB.prepare('UPDATE rooms SET stock = stock + 1 WHERE id = ?').bind(order.room_id)
    ])
    return rowToOrder(await q.first(env, 'SELECT * FROM orders WHERE id = ?', order.id))
  },
  'admin'
)

/* 优惠券 */
route('GET', '/coupons', async ({ env }) =>
  (await q.all(env, 'SELECT * FROM coupons ORDER BY id')).map(rowToCoupon)
)

route(
  'GET',
  '/my-coupons',
  async ({ env, auth }) => (auth.role === 'member' ? couponDetail(env, auth.sub) : []),
  'any'
)

route(
  'POST',
  '/coupons/:id/claim',
  async ({ env, auth, params }) => {
    if (auth.role !== 'member') throw new HttpError('管理员账号不能领取优惠券')
    const phone = auth.sub
    const coupon = await q.first(env, 'SELECT * FROM coupons WHERE id = ?', params.id)
    if (!coupon) throw new HttpError('优惠券不存在', 404)
    if (coupon.status !== '进行中') throw new HttpError('该优惠券已结束')
    if (coupon.used >= coupon.total) throw new HttpError('该优惠券已被领完')
    const owned = await q.first(
      env,
      'SELECT 1 AS x FROM my_coupons WHERE phone = ? AND coupon_id = ?',
      phone,
      coupon.id
    )
    if (owned) throw new HttpError('该优惠券已领取')

    const code = 'CP' + randHex(4)
    await env.DB.batch([
      env.DB.prepare(
        'INSERT INTO my_coupons (phone,coupon_id,code,claimed_at) VALUES (?,?,?,?)'
      ).bind(phone, coupon.id, code, nowText()),
      env.DB.prepare('UPDATE coupons SET used = used + 1 WHERE id = ?').bind(coupon.id)
    ])
    return couponDetail(env, phone)
  },
  'any',
  201
)

/* 积分商城 */
route('GET', '/products', async ({ env }) =>
  (await q.all(env, 'SELECT * FROM products ORDER BY id')).map(rowToProduct)
)

route(
  'GET',
  '/redemptions',
  async ({ env, auth }) =>
    auth.role === 'member'
      ? q.all(env, 'SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC', auth.sub)
      : [],
  'any'
)

route(
  'POST',
  '/products/:id/redeem',
  async ({ env, auth, params }) => {
    if (auth.role !== 'member') throw new HttpError('管理员账号不能兑换商品')
    const phone = auth.sub
    const member = await getMember(env, phone)
    const product = await q.first(env, 'SELECT * FROM products WHERE id = ?', params.id)
    if (!product) throw new HttpError('商品不存在', 404)
    if (product.status !== '上架') throw new HttpError('该商品已下架')
    if (product.stock <= 0) throw new HttpError('商品库存不足')
    if (!member || member.points < product.points) {
      throw new HttpError(`积分不足，还差 ${product.points - (member ? member.points : 0)} 积分`)
    }

    const points = member.points - product.points
    await env.DB.batch([
      env.DB.prepare('UPDATE members SET points = ?, level = ? WHERE phone = ?').bind(
        points, levelOf(points), phone
      ),
      env.DB.prepare('UPDATE products SET stock = stock - 1, sold = sold + 1 WHERE id = ?').bind(
        product.id
      ),
      env.DB.prepare(
        'INSERT INTO redemptions (phone,product_id,product_name,points,created_at) VALUES (?,?,?,?,?)'
      ).bind(phone, product.id, product.name, product.points, nowText())
    ])

    return {
      member: await getMember(env, phone),
      product: rowToProduct(await q.first(env, 'SELECT * FROM products WHERE id = ?', product.id)),
      redemptions: await q.all(
        env,
        'SELECT * FROM redemptions WHERE phone = ? ORDER BY id DESC',
        phone
      )
    }
  },
  'any',
  201
)

/* 会员管理 */
route(
  'GET',
  '/members',
  async ({ env }) => (await q.all(env, 'SELECT * FROM members ORDER BY id')).map(rowToMember),
  'admin'
)

route(
  'PATCH',
  '/members/:id',
  async ({ env, params, body }) => {
    const row = await q.first(env, 'SELECT * FROM members WHERE id = ?', params.id)
    if (!row) throw new HttpError('会员不存在', 404)
    const b = body || {}
    const points = b.points === undefined ? row.points : Number(b.points) || 0
    await q.run(
      env,
      'UPDATE members SET name=?, phone=?, level=?, points=?, total_spend=? WHERE id=?',
      b.name ?? row.name,
      b.phone ?? row.phone,
      b.level ?? levelOf(points),
      points,
      b.totalSpend === undefined ? row.total_spend : Number(b.totalSpend) || 0,
      row.id
    )
    return rowToMember(await q.first(env, 'SELECT * FROM members WHERE id = ?', row.id))
  },
  'admin'
)

/* 统计 */
route(
  'GET',
  '/stats',
  async ({ env }) => ({
    stats: await statsFor(env),
    trend: await trendFor(env),
    share: await shareFor(env)
  }),
  'admin'
)

/* 重置 */
route(
  'POST',
  '/admin/reset',
  async ({ env }) => {
    const result = await seedData(env, { force: true })
    return { ok: true, ...result }
  },
  'admin'
)

/* 商品维护 */
route(
  'POST',
  '/products',
  async ({ env, body }) => {
    const b = body || {}
    if (!b.name) throw new HttpError('请填写商品名称')
    const c = await q.first(env, 'SELECT COUNT(*) AS c FROM products')
    let seq = ((c && c.c) || 0) + 1
    let id = 'P' + String(seq).padStart(3, '0')
    while (await q.first(env, 'SELECT 1 AS x FROM products WHERE id = ?', id)) {
      seq += 1
      id = 'P' + String(seq).padStart(3, '0')
    }
    await q.run(
      env,
      'INSERT INTO products (id,name,points,stock,sold,img,status) VALUES (?,?,?,?,?,?,?)',
      id, b.name, Number(b.points) || 0, Number(b.stock) || 0, 0, b.img || 'hotel1.jpg',
      b.status || '上架'
    )
    return rowToProduct(await q.first(env, 'SELECT * FROM products WHERE id = ?', id))
  },
  'admin',
  201
)

route(
  'PATCH',
  '/products/:id',
  async ({ env, params, body }) => {
    const row = await q.first(env, 'SELECT * FROM products WHERE id = ?', params.id)
    if (!row) throw new HttpError('商品不存在', 404)
    const b = body || {}
    await q.run(
      env,
      'UPDATE products SET name=?, points=?, stock=?, status=?, img=? WHERE id=?',
      b.name ?? row.name,
      Number(b.points ?? row.points) || 0,
      Number(b.stock ?? row.stock) || 0,
      b.status ?? row.status,
      b.img ?? row.img,
      row.id
    )
    return rowToProduct(await q.first(env, 'SELECT * FROM products WHERE id = ?', row.id))
  },
  'admin'
)

/* 优惠券维护 */
route(
  'POST',
  '/coupons',
  async ({ env, body }) => {
    const b = body || {}
    if (!b.name) throw new HttpError('请填写优惠券名称')
    const c = await q.first(env, 'SELECT COUNT(*) AS c FROM coupons')
    let seq = ((c && c.c) || 0) + 1
    let id = 'C' + String(seq).padStart(3, '0')
    while (await q.first(env, 'SELECT 1 AS x FROM coupons WHERE id = ?', id)) {
      seq += 1
      id = 'C' + String(seq).padStart(3, '0')
    }
    await q.run(
      env,
      'INSERT INTO coupons (id,name,type,value,threshold,total,used,valid_until,status) VALUES (?,?,?,?,?,?,?,?,?)',
      id, b.name, b.type || '满减', Number(b.value) || 0, Number(b.threshold) || 0,
      Number(b.total) || 0, 0, b.validUntil || today(), b.status || '进行中'
    )
    return rowToCoupon(await q.first(env, 'SELECT * FROM coupons WHERE id = ?', id))
  },
  'admin',
  201
)

route(
  'PATCH',
  '/coupons/:id',
  async ({ env, params, body }) => {
    const row = await q.first(env, 'SELECT * FROM coupons WHERE id = ?', params.id)
    if (!row) throw new HttpError('优惠券不存在', 404)
    const b = body || {}
    await q.run(
      env,
      'UPDATE coupons SET name=?, type=?, value=?, threshold=?, total=?, valid_until=?, status=? WHERE id=?',
      b.name ?? row.name,
      b.type ?? row.type,
      Number(b.value ?? row.value) || 0,
      Number(b.threshold ?? row.threshold) || 0,
      Number(b.total ?? row.total) || 0,
      b.validUntil ?? row.valid_until,
      b.status ?? row.status,
      row.id
    )
    return rowToCoupon(await q.first(env, 'SELECT * FROM coupons WHERE id = ?', row.id))
  },
  'admin'
)
