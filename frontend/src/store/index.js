import { reactive, watch, computed } from 'vue'
import { seedRooms, seedCoupons, seedProducts, seedMembers, seedOrders } from '../data/mock'

const KEY = 'yunding-hotel-state-v1'

function loadSaved() {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || !Array.isArray(data.rooms) || !data.rooms.length) return null
    return data
  } catch (e) {
    return null
  }
}

function defaults() {
  return {
    user: null,
    rooms: seedRooms(),
    coupons: seedCoupons(),
    products: seedProducts(),
    members: seedMembers(),
    orders: seedOrders(),
    myCoupons: [],
    favorites: [],
    notices: []
  }
}

export const state = reactive(loadSaved() || defaults())

watch(
  state,
  (v) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(v))
    } catch (e) {
      /* ignore quota errors */
    }
  },
  { deep: true }
)

/* ---------- 工具 ---------- */
export function today() {
  return new Date().toISOString().slice(0, 10)
}

export function daysBetween(a, b) {
  if (!a || !b) return 0
  const t1 = new Date(a + 'T00:00:00').getTime()
  const t2 = new Date(b + 'T00:00:00').getTime()
  const d = Math.round((t2 - t1) / 86400000)
  return d > 0 ? d : 0
}

export function money(n) {
  return '¥' + Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

export const currentMember = computed(() => {
  if (!state.user) return null
  return state.members.find((m) => m.phone === state.user.phone) || null
})

export const myOrders = computed(() => {
  if (!state.user) return []
  return state.orders
    .filter((o) => o.phone === state.user.phone)
    .slice()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
})

export const roomById = (id) => state.rooms.find((r) => r.id === id)

export function levelOf(points) {
  if (points >= 10000) return '钻石'
  if (points >= 5000) return '金卡'
  if (points >= 2000) return '银卡'
  return '普通'
}

/* ---------- 登录 ---------- */
export function login(phone, code) {
  if (!/^1\d{10}$/.test(phone)) throw new Error('请输入正确的 11 位手机号')
  if (!code || String(code).length < 4) throw new Error('请输入 4 位验证码（演示环境任意 4 位数字即可）')
  let member = state.members.find((m) => m.phone === phone)
  if (!member) {
    member = {
      id: 'M' + String(state.members.length + 1).padStart(3, '0'),
      name: '新会员' + phone.slice(-4),
      phone,
      level: '普通',
      points: 100,
      joined: today(),
      totalSpend: 0,
      orders: 0
    }
    state.members.push(member)
  }
  state.user = { phone, name: member.name }
  return member
}

export function logout() {
  state.user = null
}

export function updateProfile(name) {
  if (!state.user) return
  const m = state.members.find((x) => x.phone === state.user.phone)
  if (m) m.name = name
  state.user.name = name
}

/* ---------- 订单 ---------- */
function orderNo() {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const seq = String(state.orders.length + 1).padStart(3, '0')
  return `H${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}${seq}`
}

export function createOrder({ room, checkIn, checkOut, guests, contactName, contactPhone, couponId }) {
  if (!state.user) throw new Error('请先登录后再预订')
  if (!checkIn || !checkOut) throw new Error('请选择入住与离店日期')
  const nights = daysBetween(checkIn, checkOut)
  if (nights <= 0) throw new Error('离店日期必须晚于入住日期')
  if (room.stock <= 0) throw new Error('该房型已满房')

  let amount = room.price * nights
  let discount = 0
  if (couponId) {
    const c = state.coupons.find((x) => x.id === couponId)
    const owned = state.myCoupons.find((x) => x.id === couponId)
    if (c && owned) {
      if (c.type === '满减' && amount >= c.threshold) discount = c.value
      else if (c.type === '折扣') discount = Math.round(amount * (c.value / 100))
      amount = Math.max(0, amount - discount)
      state.myCoupons = state.myCoupons.filter((x) => x.id !== couponId)
      const cc = state.coupons.find((x) => x.id === couponId)
      if (cc) cc.used += 1
    }
  }

  const member = currentMember.value
  const order = {
    id: orderNo(),
    member: contactName || (member && member.name) || '散客',
    phone: state.user.phone,
    roomId: room.id,
    roomName: room.name,
    checkIn,
    checkOut,
    nights,
    guests,
    amount,
    discount,
    status: '待入住',
    createdAt: new Date().toLocaleString('zh-CN', { hour12: false })
  }
  state.orders.unshift(order)
  room.stock -= 1
  if (member) {
    member.orders += 1
    member.totalSpend += amount
    member.points += Math.floor(amount / 10)
    member.level = levelOf(member.points)
  }
  return order
}

export function cancelOrder(id) {
  const o = state.orders.find((x) => x.id === id)
  if (!o || o.status !== '待入住') throw new Error('当前状态不可取消')
  o.status = '已取消'
  const room = roomById(o.roomId)
  if (room) room.stock += 1
}

export function checkInOrder(id) {
  const o = state.orders.find((x) => x.id === id)
  if (o) o.status = '已入住'
}

export function checkOutOrder(id) {
  const o = state.orders.find((x) => x.id === id)
  if (o) {
    o.status = '已完成'
    const room = roomById(o.roomId)
    if (room) room.stock += 1
  }
}

/* ---------- 会员中心 ---------- */
export function claimCoupon(id) {
  if (!state.user) throw new Error('请先登录')
  if (state.myCoupons.some((c) => c.id === id)) throw new Error('该优惠券已领取')
  const c = state.coupons.find((x) => x.id === id)
  if (!c) throw new Error('优惠券不存在')
  if (c.used >= c.total) throw new Error('该优惠券已被领完')
  state.myCoupons.push({ ...c, ownCode: 'CP' + Math.random().toString(36).slice(2, 8).toUpperCase() })
  return c
}

export function redeemProduct(id) {
  if (!state.user) throw new Error('请先登录')
  const p = state.products.find((x) => x.id === id)
  if (!p) throw new Error('商品不存在')
  if (p.stock <= 0) throw new Error('商品库存不足')
  const m = currentMember.value
  if (!m) throw new Error('会员信息异常')
  if (m.points < p.points) throw new Error('积分不足，还差 ' + (p.points - m.points) + ' 积分')
  m.points -= p.points
  p.stock -= 1
  p.sold += 1
  m.level = levelOf(m.points)
  return p
}

/* ---------- 管理后台 ---------- */
export const stats = computed(() => {
  const valid = state.orders.filter((o) => o.status !== '已取消')
  const revenue = valid.reduce((s, o) => s + o.amount, 0)
  const occupied = state.orders.filter((o) => o.status === '已入住').length
  const totalRooms = state.rooms.reduce((s, r) => s + r.stock, 0) + occupied
  return {
    revenue,
    orderCount: state.orders.length,
    memberCount: state.members.length,
    occupancy: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    avgPrice: valid.length ? Math.round(revenue / valid.length) : 0,
    pending: state.orders.filter((o) => o.status === '待入住').length
  }
})

export const revenueTrend = computed(() => {
  const labels = ['周一', '周二', '周三', '周四', '周五', '周六', '周日']
  const base = [18200, 15600, 16800, 21400, 28600, 34200, 26800]
  return labels.map((l, i) => ({ label: l, value: base[i] }))
})

export const typeShare = computed(() => {
  const map = {}
  state.orders.forEach((o) => {
    if (o.status === '已取消') return
    map[o.roomName] = (map[o.roomName] || 0) + 1
  })
  const arr = Object.entries(map).map(([name, value]) => ({ name, value }))
  arr.sort((a, b) => b.value - a.value)
  return arr.slice(0, 5)
})

export function addRoom(payload) {
  const id = 'R' + String(state.rooms.length + 1).padStart(3, '0')
  state.rooms.unshift({ id, rating: 4.8, img: 'hotel1.jpg', amenities: [], tags: [], ...payload })
}

export function updateRoom(id, payload) {
  const r = roomById(id)
  if (r) Object.assign(r, payload)
}

export function deleteRoom(id) {
  state.rooms = state.rooms.filter((r) => r.id !== id)
}

export function resetDemo() {
  const d = defaults()
  Object.keys(d).forEach((k) => {
    state[k] = d[k]
  })
}
