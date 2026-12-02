/**
 * 后端接口冒烟测试
 * 用法： node scripts/smoke.mjs [baseUrl]
 * 默认 baseUrl: http://localhost:3000
 */

const BASE = (process.argv[2] || process.env.API_BASE || 'http://localhost:3000').replace(/\/$/, '')

let passed = 0
let failed = 0
const log = (ok, name, extra = '') => {
  if (ok) passed++
  else failed++
  console.log(`${ok ? '[PASS]' : '[FAIL]'} ${name}${extra ? ' -- ' + extra : ''}`)
}

async function call(method, path, { body, token } = {}) {
  const headers = { Accept: 'application/json' }
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const res = await fetch(`${BASE}/api${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body)
  })
  const text = await res.text()
  let data = null
  try {
    data = text ? JSON.parse(text) : null
  } catch {
    data = { raw: text }
  }
  return { status: res.status, data }
}

const iso = (offset) => {
  const d = new Date()
  d.setDate(d.getDate() + offset)
  return d.toISOString().slice(0, 10)
}

async function main() {
  console.log(`\n=== 接口冒烟测试 @ ${BASE} ===\n`)

  const health = await call('GET', '/health')
  log(health.status === 200 && health.data.ok, '服务健康检查', JSON.stringify(health.data))
  log(health.data && health.data.rooms === 12, '房型种子数据 12 条', `实际 ${health.data && health.data.rooms}`)

  const rooms = await call('GET', '/rooms')
  log(rooms.status === 200 && Array.isArray(rooms.data) && rooms.data.length === 12, '房型列表接口')

  const phone = '139' + String(Date.now()).slice(-8)
  const login = await call('POST', '/auth/login', { body: { phone, code: '1234' } })
  log(login.status === 200 && !!login.data.token, '会员登录并签发 Token')
  const memberToken = login.data.token
  log(login.data.member && login.data.member.points === 100, '新会员初始 100 积分', `实际 ${login.data.member && login.data.member.points}`)

  const badLogin = await call('POST', '/auth/login', { body: { phone: '123', code: '1234' } })
  log(badLogin.status === 400, '手机号校验拦截非法输入')

  const boot = await call('GET', '/bootstrap', { token: memberToken })
  log(boot.status === 200 && boot.data.me && boot.data.me.phone === phone, 'Bootstrap 返回会员信息')

  const claim = await call('POST', '/coupons/C002/claim', { token: memberToken })
  log(claim.status === 201 && claim.data.some((c) => c.id === 'C002'), '领取优惠券')

  const dup = await call('POST', '/coupons/C002/claim', { token: memberToken })
  log(dup.status === 400, '重复领取被拒绝', dup.data && dup.data.error)

  const targetRoom = rooms.data.find((r) => r.id === 'R001')
  const stockBefore = targetRoom.stock

  const order = await call('POST', '/orders', {
    token: memberToken,
    body: {
      roomId: 'R001',
      checkIn: iso(1),
      checkOut: iso(3),
      guests: 2,
      contactName: '接口测试',
      couponId: 'C002'
    }
  })
  log(order.status === 201 && !!order.data.order, '创建订单成功', order.data.error || '')
  const created = order.data.order
  log(
    created && created.nights === 2 && created.amount === targetRoom.price * 2 - 50,
    '金额计算正确（2 晚 - 50 券）',
    created ? `amount=${created.amount}` : ''
  )

  const afterBook = await call('GET', '/rooms')
  const roomAfter = afterBook.data.find((r) => r.id === 'R001')
  log(roomAfter.stock === stockBefore - 1, '下单后库存 -1', `${stockBefore} → ${roomAfter.stock}`)

  const myOrders = await call('GET', '/orders', { token: memberToken })
  log(myOrders.status === 200 && myOrders.data.length === 1, '我的订单列表仅返回本人订单')

  const cancel = await call('POST', `/orders/${created.id}/cancel`, { token: memberToken })
  log(cancel.status === 200 && cancel.data.status === '已取消', '会员取消订单')

  const stockBack = await call('GET', '/rooms')
  log(stockBack.data.find((r) => r.id === 'R001').stock === stockBefore, '取消后库存回补')

  const admin = await call('POST', '/auth/admin', { body: { username: 'admin', password: 'admin123' } })
  log(admin.status === 200 && !!admin.data.token, '管理员登录')
  const adminToken = admin.data.token

  const badAdmin = await call('POST', '/auth/admin', { body: { username: 'admin', password: 'wrong' } })
  log(badAdmin.status === 401, '错误密码被拒绝')

  const stats = await call('GET', '/stats', { token: adminToken })
  log(stats.status === 200 && stats.data.stats && stats.data.stats.orderCount > 0, '看板统计接口')
  log(stats.data.trend && stats.data.trend.length === 7, '营收趋势返回 7 天')

  const members = await call('GET', '/members', { token: adminToken })
  log(members.status === 200 && members.data.length >= 6, '会员列表接口')

  const forbidden = await call('GET', '/members', { token: memberToken })
  log(forbidden.status === 403, '会员 Token 访问后台接口被拒绝')

  const order2 = await call('POST', '/orders', {
    token: memberToken,
    body: { roomId: 'R006', checkIn: iso(2), checkOut: iso(4), guests: 1, contactName: '接口测试2' }
  })
  log(order2.status === 201, '创建第二笔订单')

  const checkin = await call('POST', `/orders/${order2.data.order.id}/checkin`, { token: adminToken })
  log(checkin.status === 200 && checkin.data.status === '已入住', '后台办理入住')

  const checkout = await call('POST', `/orders/${order2.data.order.id}/checkout`, { token: adminToken })
  log(checkout.status === 200 && checkout.data.status === '已完成', '后台办理退房')

  const me1 = await call('GET', '/me', { token: memberToken })
  const pointsBefore = me1.data.member.points
  const allProducts = (await call('GET', '/products')).data
  const tooExpensive = allProducts.find((p) => p.status === '上架' && p.points > pointsBefore)
  const redeem = await call('POST', `/products/${tooExpensive.id}/redeem`, { token: memberToken })
  log(redeem.status === 400, '积分不足时拒绝兑换', redeem.data && redeem.data.error)
  const me2 = await call('GET', '/me', { token: memberToken })
  log(me2.data.member.points === pointsBefore, '兑换失败不扣积分')

  const prod = await call('POST', '/products', {
    token: adminToken,
    body: { name: '测试礼品券', points: 10, stock: 5, status: '上架' }
  })
  log(prod.status === 201, '后台新增积分商品')

  const redeem2 = await call('POST', `/products/${prod.data.id}/redeem`, { token: memberToken })
  log(
    redeem2.status === 201 && redeem2.data.member.points === pointsBefore - 10,
    '积分兑换扣减正确',
    `points ${pointsBefore} -> ${redeem2.data && redeem2.data.member.points}`
  )

  const roomCreate = await call('POST', '/rooms', {
    token: adminToken,
    body: { name: '接口测试房', type: '大床房', price: 999, area: 40, capacity: 2, stock: 3 }
  })
  log(roomCreate.status === 201, '后台新增房型')
  const roomPatch = await call('PATCH', `/rooms/${roomCreate.data.id}`, {
    token: adminToken,
    body: { price: 1099, status: '停售' }
  })
  log(roomPatch.status === 200 && roomPatch.data.price === 1099 && roomPatch.data.status === '停售', '后台修改房型')
  const roomDel = await call('DELETE', `/rooms/${roomCreate.data.id}`, { token: adminToken })
  log(roomDel.status === 200, '后台删除房型')

  console.log(`\n=== 结果：${passed} 通过 / ${failed} 失败 ===\n`)
  if (failed > 0) process.exitCode = 1
}

main().catch((e) => {
  console.error('测试异常：', e)
  process.exitCode = 1
})
