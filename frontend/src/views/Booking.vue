<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, roomById, money, daysBetween, today, createOrder } from '../store'
import { img } from '../utils/img'
import { toast, toastError } from '../composables/useToast'

const route = useRoute()
const router = useRouter()

const room = computed(() => roomById(route.params.id))

const checkIn = ref(String(route.query.in || today()))
const checkOut = ref(String(route.query.out || ''))
const guests = ref(Number(route.query.guests || 2))
const contactName = ref(state.user ? state.user.name : '')
const contactPhone = ref(state.user ? state.user.phone : '')
const couponId = ref('')
const remark = ref('')
const done = ref(null)
const submitting = ref(false)

const nights = computed(() => daysBetween(checkIn.value, checkOut.value))
const subtotal = computed(() => (room.value ? room.value.price * nights.value : 0))

const usableCoupons = computed(() => {
  return state.myCoupons.filter((c) => {
    if (c.type === '满减') return subtotal.value >= c.threshold
    return true
  })
})

const selectedCoupon = computed(() => state.myCoupons.find((c) => c.id === couponId.value) || null)

const discount = computed(() => {
  if (!selectedCoupon.value) return 0
  const c = selectedCoupon.value
  if (c.type === '满减') return subtotal.value >= c.threshold ? c.value : 0
  if (c.type === '折扣') return Math.round(subtotal.value * (c.value / 100))
  return 0
})

const payable = computed(() => Math.max(0, subtotal.value - discount.value))

const pointsEarn = computed(() => Math.floor(payable.value / 10))

async function submit() {
  if (!room.value) return
  submitting.value = true
  try {
    const order = await createOrder({
      roomId: room.value.id,
      room: room.value,
      checkIn: checkIn.value,
      checkOut: checkOut.value,
      guests: guests.value,
      contactName: contactName.value,
      contactPhone: contactPhone.value,
      couponId: couponId.value,
      remark: remark.value
    })
    done.value = order
    toast('预订成功，订单号 ' + order.id)
  } catch (e) {
    toastError(e)
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div v-if="!room" class="container section">
    <div class="empty">
      <div class="empty-icon">🔍</div>
      <p>房型不存在</p>
      <RouterLink to="/rooms" class="btn btn-ghost btn-sm" style="margin-top: 16px">返回房型列表</RouterLink>
    </div>
  </div>

  <div v-else-if="done" class="container section">
    <div class="success card">
      <div class="check">✓</div>
      <h2>预订成功</h2>
      <p class="muted">我们已为你锁定房间，请按时到店办理入住。</p>
      <div class="success-info">
        <div><span>订单号</span><b>{{ done.id }}</b></div>
        <div><span>房型</span><b>{{ done.roomName }}</b></div>
        <div><span>入住</span><b>{{ done.checkIn }}</b></div>
        <div><span>离店</span><b>{{ done.checkOut }}</b></div>
        <div><span>晚数</span><b>{{ done.nights }} 晚</b></div>
        <div><span>实付</span><b class="gold">{{ money(done.amount) }}</b></div>
      </div>
      <div class="row" style="justify-content: center; margin-top: 26px">
        <RouterLink to="/profile" class="btn">查看我的订单</RouterLink>
        <RouterLink to="/rooms" class="btn btn-ghost">继续浏览房型</RouterLink>
      </div>
    </div>
  </div>

  <div v-else>
    <section class="page-head">
      <div class="container">
        <span class="eyebrow">Checkout</span>
        <h1 class="title">确认订单</h1>
      </div>
    </section>

    <section class="section-sm">
      <div class="container">
        <div v-if="!state.user" class="notice card pad">
          <div>
            <b>请先登录会员账号</b>
            <p class="small muted">登录后可累计积分、使用优惠券并查看订单。</p>
          </div>
          <RouterLink :to="'/login?redirect=' + encodeURIComponent(route.fullPath)" class="btn btn-dark btn-sm">去登录</RouterLink>
        </div>

        <div class="booking-grid">
          <div class="left">
            <div class="card pad block">
              <h3 class="block-title">房间信息</h3>
              <div class="room-line">
                <img :src="img(room.img)" :alt="room.name" />
                <div class="rl-body">
                  <div class="between">
                    <b>{{ room.name }}</b>
                    <span class="badge badge-blue">{{ room.type }}</span>
                  </div>
                  <p class="small muted">{{ room.area }}㎡ · {{ room.bed }} · 可住 {{ room.capacity }} 人</p>
                  <div class="tags">
                    <span v-for="t in room.tags" :key="t" class="badge">{{ t }}</span>
                  </div>
                </div>
              </div>
            </div>

            <div class="card pad block">
              <h3 class="block-title">入住信息</h3>
              <div class="form-grid">
                <div class="field">
                  <label>入住日期</label>
                  <input v-model="checkIn" type="date" class="input" />
                </div>
                <div class="field">
                  <label>离店日期</label>
                  <input v-model="checkOut" type="date" class="input" />
                </div>
                <div class="field">
                  <label>入住人数</label>
                  <select v-model.number="guests" class="select">
                    <option v-for="n in room.capacity" :key="n" :value="n">{{ n }} 位</option>
                  </select>
                </div>
                <div class="field">
                  <label>入住人姓名</label>
                  <input v-model="contactName" class="input" placeholder="请输入姓名" />
                </div>
                <div class="field">
                  <label>联系电话</label>
                  <input v-model="contactPhone" class="input" placeholder="用于接收确认短信" />
                </div>
                <div class="field">
                  <label>预计到店时间</label>
                  <select class="select">
                    <option>14:00 - 16:00</option>
                    <option>16:00 - 18:00</option>
                    <option>18:00 - 20:00</option>
                    <option>20:00 之后</option>
                  </select>
                </div>
              </div>
              <div class="field" style="margin-bottom: 0">
                <label>备注（选填）</label>
                <textarea v-model="remark" class="textarea" placeholder="如需要无烟房、高楼层、婴儿床等，可在此备注"></textarea>
              </div>
            </div>

            <div class="card pad block">
              <h3 class="block-title">优惠券</h3>
              <div v-if="!state.user" class="small muted">登录后可查看可用优惠券</div>
              <div v-else-if="!state.myCoupons.length" class="small muted">
                暂无优惠券，<RouterLink to="/profile?tab=coupons" class="gold">去领取 →</RouterLink>
              </div>
              <div v-else class="coupon-list">
                <label class="coupon-item">
                  <input v-model="couponId" type="radio" value="" />
                  <span>不使用优惠券</span>
                </label>
                <label
                  v-for="c in state.myCoupons"
                  :key="c.id"
                  class="coupon-item"
                  :class="{ disabled: !usableCoupons.some((u) => u.id === c.id) }"
                >
                  <input
                    v-model="couponId"
                    type="radio"
                    :value="c.id"
                    :disabled="!usableCoupons.some((u) => u.id === c.id)"
                  />
                  <span class="c-name">{{ c.name }}</span>
                  <span class="c-tag small">
                    {{ c.type === '满减' ? `满 ${c.threshold} 可用` : c.type === '折扣' ? '全房型可用' : '权益券' }}
                  </span>
                </label>
              </div>
            </div>
          </div>

          <aside class="card pad right">
            <h3 class="block-title">费用明细</h3>
            <div class="fee">
              <div class="between"><span>{{ money(room.price) }} × {{ nights }} 晚</span><b>{{ money(subtotal) }}</b></div>
              <div v-if="discount" class="between fee-discount">
                <span>优惠券抵扣</span><b>- {{ money(discount) }}</b>
              </div>
              <div class="between small muted"><span>税费与服务费</span><span>已包含</span></div>
              <div class="between small muted"><span>押金（可退）</span><span>¥300</span></div>
              <div class="between fee-total"><span>应付总额</span><b>{{ money(payable) }}</b></div>
            </div>

            <div class="points-tip">
              <span>★</span>
              <span>本次预订预计获得 <b>{{ pointsEarn }}</b> 积分</span>
            </div>

            <button class="btn btn-block" :disabled="submitting || !nights" @click="submit">提交订单</button>
            <p v-if="!nights" class="small" style="color: var(--red); margin-top: 10px">请选择离店日期，且需晚于入住日期</p>
            <p class="small muted hint">提交即视为同意《入住条款》。演示环境不产生真实扣款。</p>
          </aside>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-head {
  background: #1a1a1c;
  color: #f7f1df;
  padding: 40px 0;
}

.page-head .title {
  color: #f7f1df;
  margin-top: 14px;
}

.page-head .eyebrow {
  color: var(--gold-light);
}

.notice {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 22px;
  border-color: rgba(212, 175, 55, 0.4);
  background: #fffdf6;
  flex-wrap: wrap;
}

.booking-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 24px;
  align-items: start;
}

.block {
  margin-bottom: 22px;
}

.block-title {
  font-family: var(--serif);
  font-size: 18px;
  margin-bottom: 18px;
  padding-bottom: 12px;
  border-bottom: 1px solid var(--line);
}

.room-line {
  display: flex;
  gap: 16px;
}

.room-line img {
  width: 130px;
  height: 92px;
  object-fit: cover;
  border-radius: 10px;
  flex: none;
}

.rl-body {
  flex: 1;
}

.rl-body b {
  font-family: var(--serif);
  font-size: 17px;
}

.tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 10px;
}

.form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 0 18px;
}

.coupon-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.coupon-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 16px;
  border: 1px solid var(--line);
  border-radius: 10px;
  cursor: pointer;
  transition: all 0.16s ease;
  font-size: 14px;
}

.coupon-item:hover {
  border-color: var(--gold);
}

.coupon-item.disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.coupon-item input {
  accent-color: var(--gold);
}

.c-name {
  flex: 1;
  font-weight: 600;
}

.c-tag {
  color: var(--gold-dark);
}

.right {
  position: sticky;
  top: 92px;
}

.fee {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 14px;
}

.fee-discount {
  color: var(--red);
}

.fee-total {
  border-top: 1px solid var(--line);
  padding-top: 14px;
  margin-top: 4px;
  font-size: 16px;
}

.fee-total b {
  font-family: var(--serif);
  font-size: 26px;
  color: var(--gold-dark);
}

.points-tip {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 18px 0;
  padding: 10px 14px;
  border-radius: 10px;
  background: #fdf8e9;
  color: var(--gold-dark);
  font-size: 13px;
}

.hint {
  margin-top: 12px;
  text-align: center;
  line-height: 1.7;
}

/* 成功 */
.success {
  max-width: 560px;
  margin: 0 auto;
  padding: 46px 40px;
  text-align: center;
}

.check {
  width: 66px;
  height: 66px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin: 0 auto 20px;
  background: rgba(46, 158, 107, 0.12);
  color: var(--green);
  font-size: 30px;
  font-weight: 700;
}

.success h2 {
  font-family: var(--serif);
  font-size: 26px;
  margin-bottom: 8px;
}

.success-info {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 14px;
  margin-top: 28px;
  text-align: left;
  background: #faf9f6;
  border-radius: var(--radius);
  padding: 22px;
}

.success-info div {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.success-info span {
  font-size: 12px;
  color: var(--muted);
}

.success-info b {
  font-size: 14px;
}

@media (max-width: 960px) {
  .booking-grid {
    grid-template-columns: 1fr;
  }
  .right {
    position: static;
  }
}

@media (max-width: 640px) {
  .form-grid {
    grid-template-columns: 1fr;
  }
  .success-info {
    grid-template-columns: 1fr;
  }
}
</style>
