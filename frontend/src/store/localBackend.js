// 本地演示后端：当真实 API 不可用时，保证站点仍可完整操作（数据存 localStorage）
import { seedRooms, seedCoupons, seedProducts, seedMembers, seedOrders } from '../data/mock'

const today = () => new Date().toISOString().slice(0, 10)

const daysBetween = (a, b) => {
  if (!a || !b) return 0
  const t1 = new Date(a + 'T00:00:00').getTime()
  const t2 = new Date(b + 'T00:00:00').getTime()
  const d = Math.round((t2 - t1) / 86400000)
  return d > 0 ? d : 0
}

const levelOf = (points) => {
  if (points >= 10000) return '钻石'
  if (points >= 5000) return '金卡'
  if (points >= 2000) return '银卡'
  return '普通'
}

function seedInto(state) {
  state.rooms = seedRooms()
  state.coupons = seedCoupons()
  state.products = seedProducts()
  state.members = seedMembers()
  state.orders = seedOrders().map((o) => ({ ...o, discount: o.discount || 0 }))
  state.myCoupons = []
  state.redemptions = []
  state.me = null
  state.user = null
}

function orderNo(state) {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  const prefix = `H${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}`
  const seq = String(state.orders.length + 1).padStart(3, '0')
  return prefix + seq
}

export function createLocalBackend(state) {
  const findRoom = (id) => state.rooms.find((r) => r.id === id)
  const memberOf = (phone) => state.members.find((m) => m.phone === phone)

  return {
    hydrate() {
      if (!state.rooms || !state.rooms.length) seedInto(state)
      if (state.user) {
        state.me = memberOf(state.user.phone) || null
        if (!state.me) state.user = null
      }
    },

    login(phone, code) {
      if (!/^1\d{10}$/.test(phone)) throw new Error('请输入正确的 11 位手机号')
      if (!code || String(code).length < 4) {
        throw new Error('请输入 4 位验证码（演示环境任意 4 位数字）')
      }
      let member = memberOf(phone)
      if (!member) {
        member = {
          id: 'M' + String(state.members.length + 1).padStart(3, '0'),
          name: '新会员' + String(phone).slice(-4),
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
      state.me = member
      return member
    },

    updateProfile(name) {
      if (!state.me) throw new Error('请先登录')
      const n = String(name || '').trim()
      if (!n) throw new Error('昵称不能为空')
      state.me.name = n
      const m = memberOf(state.me.phone)
      if (m) m.name = n
      if (state.user) state.user.name = n
      return state.me
    },

    createOrder(payload) {
      if (!state.me) throw new Error('请先登录后再预订')
      const room = findRoom(payload.roomId || (payload.room && payload.room.id))
      if (!room) throw new Error('房型不存在')
      if (room.status !== '在售') throw new Error('该房型暂不可预订')
      if (room.stock <= 0) throw new Error('该房型已满房')

      const { checkIn, checkOut } = payload
      if (!checkIn || !checkOut) throw new Error('请选择入住与离店日期')
      const nights = daysBetween(checkIn, checkOut)
      if (nights <= 0) throw new Error('离店日期必须晚于入住日期')

      let amount = room.price * nights
      let discount = 0
      if (payload.couponId) {
        const idx = state.myCoupons.findIndex((c) => c.id === payload.couponId)
        if (idx === -1) throw new Error('优惠券不存在或已使用')
        const coupon = state.myCoupons[idx]
        if (coupon.type === '满减') {
          if (amount < coupon.threshold) throw new Error(`该券需满 ¥${coupon.threshold} 可用`)
          discount = coupon.value
        } else if (coupon.type === '折扣') {
          discount = Math.round(amount * (coupon.value / 100))
        }
        amount = Math.max(0, amount - discount)
        state.myCoupons.splice(idx, 1)
        const c = state.coupons.find((x) => x.id === coupon.id)
        if (c) c.used += 1
      }

      const order = {
        id: orderNo(state),
        member: payload.contactName || state.me.name,
        phone: state.me.phone,
        roomId: room.id,
        roomName: room.name,
        checkIn,
        checkOut,
        nights,
        guests: Number(payload.guests) || 1,
        amount,
        discount,
        status: '待入住',
        createdAt: new Date().toLocaleString('zh-CN', { hour12: false })
      }

      room.stock -= 1
      state.orders.unshift(order)

      const m = memberOf(state.me.phone)
      if (m) {
        m.orders = (m.orders || 0) + 1
        m.totalSpend = (m.totalSpend || 0) + amount
        m.points += Math.floor(amount / 10)
        m.level = levelOf(m.points)
        state.me = m
      }
      return order
    },

    cancelOrder(id) {
      const o = state.orders.find((x) => x.id === id)
      if (!o) throw new Error('订单不存在')
      if (o.status !== '待入住') throw new Error('当前状态不可取消')
      o.status = '已取消'
      const room = findRoom(o.roomId)
      if (room) room.stock += 1
      return o
    },

    checkInOrder(id) {
      const o = state.orders.find((x) => x.id === id)
      if (!o) throw new Error('订单不存在')
      if (o.status !== '待入住') throw new Error('仅待入住订单可办理入住')
      o.status = '已入住'
      return o
    },

    checkOutOrder(id) {
      const o = state.orders.find((x) => x.id === id)
      if (!o) throw new Error('订单不存在')
      if (o.status !== '已入住') throw new Error('仅已入住订单可办理退房')
      o.status = '已完成'
      const room = findRoom(o.roomId)
      if (room) room.stock += 1
      return o
    },

    claimCoupon(id) {
      if (!state.me) throw new Error('请先登录')
      if (state.myCoupons.some((c) => c.id === id)) throw new Error('该优惠券已领取')
      const c = state.coupons.find((x) => x.id === id)
      if (!c) throw new Error('优惠券不存在')
      if (c.status !== '进行中') throw new Error('该优惠券已结束')
      if (c.used >= c.total) throw new Error('该优惠券已被领完')
      c.used += 1
      const owned = {
        ...c,
        ownCode: 'CP' + Math.random().toString(36).slice(2, 8).toUpperCase(),
        claimedAt: new Date().toLocaleString('zh-CN', { hour12: false })
      }
      state.myCoupons.unshift(owned)
      return owned
    },

    redeemProduct(id) {
      if (!state.me) throw new Error('请先登录')
      const p = state.products.find((x) => x.id === id)
      if (!p) throw new Error('商品不存在')
      if (p.status !== '上架') throw new Error('该商品已下架')
      if (p.stock <= 0) throw new Error('商品库存不足')
      const m = memberOf(state.me.phone) || state.me
      if (m.points < p.points) throw new Error(`积分不足，还差 ${p.points - m.points} 积分`)
      m.points -= p.points
      m.level = levelOf(m.points)
      p.stock -= 1
      p.sold += 1
      state.me = m
      const rec = {
        id: Date.now(),
        product_name: p.name,
        points: p.points,
        created_at: new Date().toLocaleString('zh-CN', { hour12: false })
      }
      state.redemptions.unshift(rec)
      return { product: p, member: m }
    },

    addRoom(payload) {
      const id = 'R' + String(state.rooms.length + 1).padStart(3, '0')
      const room = {
        id,
        rating: 4.8,
        img: 'hotel1.jpg',
        tags: [],
        amenities: [],
        desc: '',
        status: '在售',
        ...payload
      }
      state.rooms.unshift(room)
      return room
    },

    updateRoom(id, payload) {
      const r = findRoom(id)
      if (!r) throw new Error('房型不存在')
      Object.assign(r, payload)
      return r
    },

    deleteRoom(id) {
      const i = state.rooms.findIndex((r) => r.id === id)
      if (i === -1) throw new Error('房型不存在')
      state.rooms.splice(i, 1)
    },

    updateMember(id, payload) {
      const m = state.members.find((x) => x.id === id)
      if (!m) throw new Error('会员不存在')
      Object.assign(m, payload)
      if (payload.points !== undefined) m.level = levelOf(Number(payload.points) || 0)
      return m
    },

    addProduct(payload) {
      const id = 'P' + String(state.products.length + 1).padStart(3, '0')
      const p = { id, sold: 0, img: 'hotel1.jpg', status: '上架', ...payload }
      state.products.unshift(p)
      return p
    },

    updateProduct(id, payload) {
      const p = state.products.find((x) => x.id === id)
      if (!p) throw new Error('商品不存在')
      Object.assign(p, payload)
      return p
    },

    addCoupon(payload) {
      const id = 'C' + String(state.coupons.length + 1).padStart(3, '0')
      const c = { id, used: 0, status: '进行中', ...payload }
      state.coupons.unshift(c)
      return c
    },

    updateCoupon(id, payload) {
      const c = state.coupons.find((x) => x.id === id)
      if (!c) throw new Error('优惠券不存在')
      Object.assign(c, payload)
      return c
    },

    reset() {
      seedInto(state)
    }
  }
}
