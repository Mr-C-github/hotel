import { reactive, computed, watch } from 'vue'
import { api, tokens, ApiError, resolveEndpoint, resetEndpointCache } from '../api/client'
import { createLocalBackend } from './localBackend'

/* ================= 状态 ================= */
export const state = reactive({
  mode: 'local', // 'server' | 'local'
  ready: false,
  connecting: false,
  bootError: '',
  apiBase: '',
  candidates: [],
  serverInfo: null,
  user: null,
  admin: null,
  me: null,
  rooms: [],
  coupons: [],
  products: [],
  members: [],
  orders: [],
  myCoupons: [],
  redemptions: [],
  stats: null,
  trend: [],
  share: []
})

const LS_CACHE = 'yunding-hotel-local-v1'
const local = createLocalBackend(state)

/* ================= 本地模式持久化 ================= */
function loadLocalCache() {
  try {
    const raw = localStorage.getItem(LS_CACHE)
    if (!raw) return null
    const d = JSON.parse(raw)
    if (!d || !Array.isArray(d.rooms) || !d.rooms.length) return null
    return d
  } catch {
    return null
  }
}

function applyLocalCache() {
  const cached = loadLocalCache()
  if (cached) {
    state.rooms = cached.rooms
    state.coupons = cached.coupons || []
    state.products = cached.products || []
    state.members = cached.members || []
    state.orders = cached.orders || []
    state.myCoupons = cached.myCoupons || []
    state.redemptions = cached.redemptions || []
    const phone = cached.userPhone || null
    state.me = phone ? state.members.find((m) => m.phone === phone) || null : null
    state.user = state.me ? { phone: state.me.phone, name: state.me.name } : null
  }
  local.hydrate()
}

watch(
  state,
  (v) => {
    if (v.mode !== 'local' || !v.rooms.length) return
    try {
      localStorage.setItem(
        LS_CACHE,
        JSON.stringify({
          rooms: v.rooms,
          coupons: v.coupons,
          products: v.products,
          members: v.members,
          orders: v.orders,
          myCoupons: v.myCoupons,
          redemptions: v.redemptions,
          userPhone: v.user ? v.user.phone : null
        })
      )
    } catch {
      /* ignore quota */
    }
  },
  { deep: true }
)

/* ================= 引导 / 刷新 ================= */
function applyServerData(data) {
  state.rooms = data.rooms || []
  state.coupons = data.coupons || []
  state.products = data.products || []
  state.myCoupons = data.myCoupons || []
  state.redemptions = data.redemptions || []
  state.members = data.members || []
  state.orders = data.orders || []
  state.stats = data.stats || null
  state.trend = data.trend || []
  state.share = data.share || []
  state.admin = data.admin || null
  state.me = data.me || null
  state.user = data.me ? { phone: data.me.phone, name: data.me.name } : null
}

async function fetchAll() {
  const memberTok = tokens.member
  const adminTok = tokens.admin

  if (adminTok) {
    const data = await api.get('/bootstrap', { token: adminTok })
    if (memberTok) {
      try {
        const mine = await api.get('/me', { token: memberTok })
        data.me = mine.member || null
        data.myCoupons = mine.myCoupons || []
      } catch (e) {
        if (e instanceof ApiError && e.status === 401) tokens.member = ''
      }
    }
    return data
  }

  if (memberTok) {
    try {
      return await api.get('/bootstrap', { token: memberTok })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        tokens.member = ''
        return await api.get('/bootstrap')
      }
      throw e
    }
  }

  return await api.get('/bootstrap')
}

export async function refresh() {
  if (state.mode === 'local') {
    local.hydrate()
    return
  }
  const data = await fetchAll()
  applyServerData(data)
}

let bootPromise = null
export function bootstrap() {
  if (bootPromise) return bootPromise
  bootPromise = (async () => {
    try {
      const ep = await resolveEndpoint({ perTry: 8000, totalBudget: 24000 })
      state.apiBase = ep.base
      state.candidates = ep.tried
      if (!ep.health) {
        throw new Error(
          ep.tried.length
            ? `已尝试 ${ep.tried.length} 个后端地址均不可达（服务可能正在冷启动）`
            : '未配置后端地址'
        )
      }
      state.serverInfo = ep.health
      state.mode = 'server'
      await refresh()
      state.bootError = ''
    } catch (e) {
      state.mode = 'local'
      state.bootError = e && e.message ? e.message : String(e)
      applyLocalCache()
    } finally {
      state.ready = true
    }
    return state.mode
  })()
  return bootPromise
}

/**
 * 重新尝试连接后端（服务冷启动/隧道重启后手动重试）
 */
export async function retryServer() {
  state.connecting = true
  resetEndpointCache()
  bootPromise = null
  try {
    return await bootstrap()
  } finally {
    state.connecting = false
  }
}

/* ================= 工具 ================= */
export function today() {
  return new Date().toISOString().slice(0, 10)
}

export function daysBetween(a, b) {
  if (!a || !b) return 0
  const t1 = new Date(a + 'T00:00:00').getTime()
  const t2 = new Date(b + 'T00:00:00').getTime()
  const d = Math.round((t2 - t1) / 86400000)
  return isNaN(d) || d < 0 ? 0 : d
}

export function money(n) {
  return '¥' + Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: 0 })
}

export function levelOf(points) {
  if (points >= 10000) return '钻石'
  if (points >= 5000) return '金卡'
  if (points >= 2000) return '银卡'
  return '普通'
}

export const roomById = (id) => state.rooms.find((r) => r.id === id)

export const currentMember = computed(() => state.me || null)

export const myOrders = computed(() => {
  if (!state.user) return []
  return state.orders
    .filter((o) => o.phone === state.user.phone)
    .slice()
    .sort((a, b) => (String(a.createdAt) < String(b.createdAt) ? 1 : -1))
})

export const isServerMode = computed(() => state.mode === 'server')

/* ================= 统计（后台） ================= */
function localStats() {
  const orders = state.orders
  const valid = orders.filter((o) => o.status !== '已取消')
  const revenue = valid.reduce((s, o) => s + o.amount, 0)
  const occupied = orders.filter((o) => o.status === '已入住').length
  const totalRooms = state.rooms.reduce((s, r) => s + r.stock, 0) + occupied
  return {
    revenue,
    orderCount: orders.length,
    memberCount: state.members.length,
    occupancy: totalRooms ? Math.round((occupied / totalRooms) * 100) : 0,
    avgPrice: valid.length ? Math.round(revenue / valid.length) : 0,
    pending: orders.filter((o) => o.status === '待入住').length
  }
}

export const stats = computed(() =>
  state.mode === 'server' && state.stats
    ? state.stats
    : localStats()
)

export const revenueTrend = computed(() => {
  if (state.mode === 'server' && state.trend && state.trend.length) return state.trend
  const out = []
  const fmt = (d) => {
    const p = (n) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
  }
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const day = fmt(d)
    const value = state.orders
      .filter((o) => o.checkIn === day && o.status !== '已取消')
      .reduce((s, o) => s + o.amount, 0)
    out.push({ label: day.slice(5), value, date: day })
  }
  return out
})

export const typeShare = computed(() => {
  if (state.mode === 'server' && state.share && state.share.length) return state.share
  const map = {}
  state.orders.forEach((o) => {
    if (o.status === '已取消') return
    map[o.roomName] = (map[o.roomName] || 0) + 1
  })
  return Object.entries(map)
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value)
    .slice(0, 5)
})

/* ================= 会员认证 ================= */
export async function login(phone, code) {
  if (state.mode === 'server') {
    const res = await api.post('/auth/login', { phone, code })
    tokens.member = res.token
    tokens.admin = ''
    state.me = res.member
    state.user = { phone: res.member.phone, name: res.member.name }
    state.admin = null
    await refresh()
    return state.me
  }
  return local.login(phone, code)
}

export async function logout() {
  tokens.member = ''
  if (state.mode === 'server') {
    state.me = null
    state.user = null
    try {
      await refresh()
    } catch {
      /* ignore */
    }
  } else {
    local.hydrate()
    state.me = null
    state.user = null
  }
}

export async function updateProfile(name) {
  if (state.mode === 'server') {
    const res = await api.patch('/me', { name }, { token: tokens.member })
    state.me = res.member
    if (state.user) state.user.name = res.member.name
    return res.member
  }
  return local.updateProfile(name)
}

/* ================= 管理员认证 ================= */
export async function adminLogin(username, password) {
  if (state.mode !== 'server') {
    state.admin = { username: username || 'demo' }
    return state.admin
  }
  const res = await api.post('/auth/admin', { username, password })
  tokens.admin = res.token
  state.admin = res.admin
  await refresh()
  return res.admin
}

export async function adminLogout() {
  tokens.admin = ''
  state.admin = null
  if (state.mode === 'server') {
    try {
      await refresh()
    } catch {
      /* ignore */
    }
  }
}

/* ================= 订单 ================= */
export async function createOrder(payload) {
  if (state.mode === 'server') {
    const res = await api.post('/orders', payload, { token: tokens.member })
    await refresh()
    return res.order
  }
  return local.createOrder(payload)
}

export async function cancelOrder(id) {
  if (state.mode === 'server') {
    const res = await api.post(`/orders/${id}/cancel`, {}, { token: tokens.member })
    await refresh()
    return res
  }
  return local.cancelOrder(id)
}

export async function checkInOrder(id) {
  if (state.mode === 'server') {
    const res = await api.post(`/orders/${id}/checkin`, {}, { token: tokens.admin })
    await refresh()
    return res
  }
  return local.checkInOrder(id)
}

export async function checkOutOrder(id) {
  if (state.mode === 'server') {
    const res = await api.post(`/orders/${id}/checkout`, {}, { token: tokens.admin })
    await refresh()
    return res
  }
  return local.checkOutOrder(id)
}

/* ================= 优惠券 ================= */
export async function claimCoupon(id) {
  if (state.mode === 'server') {
    await api.post(`/coupons/${id}/claim`, {}, { token: tokens.member })
    await refresh()
    return state.myCoupons.find((c) => c.id === id) || null
  }
  return local.claimCoupon(id)
}

/* ================= 积分商城 ================= */
export async function redeemProduct(id) {
  if (state.mode === 'server') {
    const res = await api.post(`/products/${id}/redeem`, {}, { token: tokens.member })
    await refresh()
    return res
  }
  return local.redeemProduct(id)
}

/* ================= 后台数据维护 ================= */
export async function addRoom(payload) {
  if (state.mode === 'server') {
    const room = await api.post('/rooms', payload, { token: tokens.admin })
    await refresh()
    return room
  }
  return local.addRoom(payload)
}

export async function updateRoom(id, payload) {
  if (state.mode === 'server') {
    const room = await api.patch(`/rooms/${id}`, payload, { token: tokens.admin })
    await refresh()
    return room
  }
  return local.updateRoom(id, payload)
}

export async function deleteRoom(id) {
  if (state.mode === 'server') {
    await api.del(`/rooms/${id}`, { token: tokens.admin })
    await refresh()
    return
  }
  return local.deleteRoom(id)
}

export async function updateMember(id, payload) {
  if (state.mode === 'server') {
    const m = await api.patch(`/members/${id}`, payload, { token: tokens.admin })
    await refresh()
    return m
  }
  return local.updateMember(id, payload)
}

export async function addProduct(payload) {
  if (state.mode === 'server') {
    const p = await api.post('/products', payload, { token: tokens.admin })
    await refresh()
    return p
  }
  return local.addProduct(payload)
}

export async function updateProduct(id, payload) {
  if (state.mode === 'server') {
    const p = await api.patch(`/products/${id}`, payload, { token: tokens.admin })
    await refresh()
    return p
  }
  return local.updateProduct(id, payload)
}

export async function addCoupon(payload) {
  if (state.mode === 'server') {
    const c = await api.post('/coupons', payload, { token: tokens.admin })
    await refresh()
    return c
  }
  return local.addCoupon(payload)
}

export async function updateCoupon(id, payload) {
  if (state.mode === 'server') {
    const c = await api.patch(`/coupons/${id}`, payload, { token: tokens.admin })
    await refresh()
    return c
  }
  return local.updateCoupon(id, payload)
}

export async function resetDemo() {
  if (state.mode === 'server') {
    await api.post('/admin/reset', {}, { token: tokens.admin })
    await refresh()
    return
  }
  local.reset()
}
