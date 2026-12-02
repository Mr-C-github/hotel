<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  state,
  currentMember,
  myOrders,
  money,
  cancelOrder,
  claimCoupon,
  updateProfile,
  levelOf
} from '../store'
import { toast, toastError } from '../composables/useToast'

const route = useRoute()
const router = useRouter()

const tab = ref(String(route.query.tab || 'overview'))
const statusFilter = ref('全部')
const editing = ref(false)
const nameInput = ref('')

const member = currentMember
const orders = myOrders

const tabs = [
  { id: 'overview', label: '会员概览' },
  { id: 'orders', label: '我的订单' },
  { id: 'coupons', label: '我的优惠券' },
  { id: 'points', label: '积分明细' }
]

const statuses = ['全部', '待入住', '已入住', '已完成', '已取消']

const filteredOrders = computed(() => {
  if (statusFilter.value === '全部') return orders.value
  return orders.value.filter((o) => o.status === statusFilter.value)
})

const myOrderCount = computed(() => orders.value.length)
const totalSpend = computed(() => orders.value.filter((o) => o.status !== '已取消').reduce((s, o) => s + o.amount, 0))

const claimable = computed(() => {
  return state.coupons.filter((c) => !state.myCoupons.some((m) => m.id === c.id) && c.used < c.total)
})

const nextLevel = computed(() => {
  if (!member.value) return null
  const p = member.value.points
  if (p >= 10000) return null
  const target = p < 2000 ? 2000 : p < 5000 ? 5000 : 10000
  const lvl = levelOf(target)
  return { target, lvl, need: target - p, percent: Math.min(100, Math.round((p / target) * 100)) }
})

const statusClass = (s) => ({
  'badge-green': s === '已完成',
  'badge-blue': s === '已入住',
  'badge-orange': s === '待入住',
  'badge-red': s === '已取消'
})

function changeTab(t) {
  tab.value = t
  router.replace({ query: { ...route.query, tab: t } })
}

async function doCancel(o) {
  try {
    await cancelOrder(o.id)
    toast('订单已取消')
  } catch (e) {
    toastError(e)
  }
}

async function doClaim(c) {
  try {
    await claimCoupon(c.id)
    toast('领取成功：' + c.name)
  } catch (e) {
    toastError(e)
  }
}

async function saveName() {
  if (!nameInput.value.trim()) {
    toastError(new Error('昵称不能为空'))
    return
  }
  try {
    await updateProfile(nameInput.value.trim())
    editing.value = false
    toast('资料已更新')
  } catch (e) {
    toastError(e)
  }
}

onMounted(() => {
  if (!state.user) {
    router.replace('/login?redirect=' + encodeURIComponent('/profile'))
  } else if (member.value) {
    nameInput.value = member.value.name
  }
})

watch(member, (m) => {
  if (m && !editing.value) nameInput.value = m.name
})
</script>

<template>
  <div v-if="state.user && member">
    <section class="profile-head">
      <div class="container head-inner">
        <div class="p-user">
          <span class="p-avatar">{{ member.name.slice(0, 1) }}</span>
          <div class="p-meta">
            <div class="row">
              <h1>{{ member.name }}</h1>
              <span class="level-tag" :class="'lvl-' + member.level">{{ member.level }}会员</span>
            </div>
            <p class="small">手机号 {{ member.phone.replace(/(\d{3})\d{4}(\d{4})/, '$1****$2') }} · {{ member.joined }} 加入</p>
          </div>
          <button class="btn btn-ghost btn-sm" @click="editing = true">编辑昵称</button>
        </div>

        <div class="p-stats">
          <div><b>{{ member.points.toLocaleString() }}</b><span>可用积分</span></div>
          <div><b>{{ myOrderCount }}</b><span>累计订单</span></div>
          <div><b>{{ money(totalSpend) }}</b><span>累计消费</span></div>
          <div><b>{{ state.myCoupons.length }}</b><span>可用券</span></div>
        </div>
      </div>
    </section>

    <section class="section-sm">
      <div class="container">
        <div class="tabs">
          <button
            v-for="t in tabs"
            :key="t.id"
            class="tab"
            :class="{ active: tab === t.id }"
            @click="changeTab(t.id)"
          >
            {{ t.label }}
          </button>
        </div>

        <!-- 概览 -->
        <div v-if="tab === 'overview'" class="tab-panel">
          <div class="ov-grid">
            <div class="card pad ov-card">
              <h3 class="card-title">等级进度</h3>
              <template v-if="nextLevel">
                <div class="between small">
                  <span class="muted">距离 {{ nextLevel.lvl }}会员</span>
                  <span class="gold">还差 {{ nextLevel.need }} 积分</span>
                </div>
                <div class="progress"><span :style="{ width: nextLevel.percent + '%' }"></span></div>
                <p class="small muted" style="margin-top: 10px">
                  消费 1 元累计 1 积分，等级与积分实时同步更新。
                </p>
              </template>
              <template v-else>
                <p class="gold" style="font-size: 28px; font-family: var(--serif)">最高等级</p>
                <p class="small muted">已达成钻石会员，享受全部专属礼遇。</p>
              </template>
              <RouterLink to="/points" class="btn btn-ghost btn-sm" style="margin-top: 16px">去积分商城 →</RouterLink>
            </div>

            <div class="card pad ov-card">
              <div class="between">
                <h3 class="card-title">最近订单</h3>
                <button class="link-btn" @click="changeTab('orders')">全部订单 →</button>
              </div>
              <div v-if="orders.length" class="mini-orders">
                <div v-for="o in orders.slice(0, 3)" :key="o.id" class="mo">
                  <div>
                    <b>{{ o.roomName }}</b>
                    <p class="small muted">{{ o.checkIn }} → {{ o.checkOut }} · {{ o.nights }} 晚</p>
                  </div>
                  <div class="mo-right">
                    <span class="badge" :class="statusClass(o.status)">{{ o.status }}</span>
                    <b class="small">{{ money(o.amount) }}</b>
                  </div>
                </div>
              </div>
              <div v-else class="small muted">还没有订单，去挑一间喜欢的房型吧。</div>
            </div>

            <div class="card pad ov-card">
              <div class="between">
                <h3 class="card-title">待领取优惠券</h3>
                <button class="link-btn" @click="changeTab('coupons')">更多 →</button>
              </div>
              <div v-if="claimable.length" class="mini-coupons">
                <div v-for="c in claimable.slice(0, 3)" :key="c.id" class="mc">
                  <div>
                    <b>{{ c.name }}</b>
                    <p class="small muted">有效期至 {{ c.validUntil }}</p>
                  </div>
                  <button class="btn btn-sm" @click="doClaim(c)">领取</button>
                </div>
              </div>
              <div v-else class="small muted">暂无新的优惠券。</div>
            </div>
          </div>
        </div>

        <!-- 订单 -->
        <div v-if="tab === 'orders'" class="tab-panel">
          <div class="filters" style="margin-bottom: 18px">
            <button
              v-for="s in statuses"
              :key="s"
              class="chip"
              :class="{ active: statusFilter === s }"
              @click="statusFilter = s"
            >
              {{ s }}
            </button>
          </div>

          <div v-if="filteredOrders.length" class="order-list">
            <article v-for="o in filteredOrders" :key="o.id" class="order-card card">
              <div class="oc-head">
                <div class="row">
                  <span class="small muted">订单号 {{ o.id }}</span>
                  <span class="small muted">·</span>
                  <span class="small muted">{{ o.createdAt }}</span>
                </div>
                <span class="badge" :class="statusClass(o.status)">{{ o.status }}</span>
              </div>
              <div class="oc-body">
                <div class="oc-info">
                  <h3>{{ o.roomName }}</h3>
                  <p class="small muted">
                    {{ o.checkIn }} 入住 → {{ o.checkOut }} 离店 · {{ o.nights }} 晚 · {{ o.guests }} 人
                  </p>
                </div>
                <div class="oc-price">
                  <span v-if="o.discount" class="small muted">已优惠 {{ money(o.discount) }}</span>
                  <b>{{ money(o.amount) }}</b>
                </div>
              </div>
              <div class="oc-foot">
                <button v-if="o.status === '待入住'" class="btn btn-danger btn-sm" @click="doCancel(o)">取消订单</button>
                <RouterLink v-if="o.status === '已完成'" :to="'/rooms/' + o.roomId" class="btn btn-ghost btn-sm">再次预订</RouterLink>
                <span v-if="o.status === '已入住'" class="small muted">已入住，如需续住请联系前台</span>
                <span v-if="o.status === '已取消'" class="small muted">订单已取消</span>
              </div>
            </article>
          </div>
          <div v-else class="empty">
            <div class="empty-icon">📋</div>
            <p>暂无相关订单</p>
            <RouterLink to="/rooms" class="btn btn-sm" style="margin-top: 16px">去预订</RouterLink>
          </div>
        </div>

        <!-- 优惠券 -->
        <div v-if="tab === 'coupons'" class="tab-panel">
          <h3 class="sec-title">我的优惠券 <span class="muted small">（{{ state.myCoupons.length }}）</span></h3>
          <div v-if="state.myCoupons.length" class="coupon-grid">
            <div v-for="c in state.myCoupons" :key="c.id" class="coupon">
              <div class="cp-left">
                <b v-if="c.type === '满减'">{{ money(c.value) }}</b>
                <b v-else-if="c.type === '折扣'">9 折</b>
                <b v-else>权益</b>
                <span class="small">{{ c.type === '满减' ? `满 ${c.threshold} 可用` : c.type === '折扣' ? '全房型' : '专属权益' }}</span>
              </div>
              <div class="cp-right">
                <b>{{ c.name }}</b>
                <p class="small muted">有效期至 {{ c.validUntil }}</p>
                <p class="small muted">券码 {{ c.ownCode }}</p>
              </div>
            </div>
          </div>
          <div v-else class="empty">
            <div class="empty-icon">🎫</div>
            <p>还没有优惠券，去领取吧</p>
          </div>

          <h3 class="sec-title" style="margin-top: 34px">可领取优惠券</h3>
          <div class="coupon-grid">
            <div v-for="c in claimable" :key="c.id" class="coupon claim">
              <div class="cp-left">
                <b>{{ c.type === '满减' ? money(c.value) : c.type === '折扣' ? '9 折' : '权益' }}</b>
                <span class="small">{{ c.type === '满减' ? `满 ${c.threshold} 可用` : '全房型' }}</span>
              </div>
              <div class="cp-right">
                <b>{{ c.name }}</b>
                <p class="small muted">有效期至 {{ c.validUntil }} · 剩余 {{ c.total - c.used }} 张</p>
                <button class="btn btn-sm" style="margin-top: 8px" @click="doClaim(c)">立即领取</button>
              </div>
            </div>
          </div>
        </div>

        <!-- 积分 -->
        <div v-if="tab === 'points'" class="tab-panel">
          <div class="points-hero card pad">
            <div>
              <p class="small muted">当前可用积分</p>
              <b class="points-num">{{ member.points.toLocaleString() }}</b>
              <p class="small muted">当前等级：{{ member.level }} 会员 · 1 元 = 1 积分</p>
            </div>
            <RouterLink to="/points" class="btn">去积分商城兑换</RouterLink>
          </div>

          <h3 class="sec-title">积分规则</h3>
          <ul class="rules">
            <li><span>消费累计</span><b>每消费 1 元累计 1 积分，退房后 T+1 到账</b></li>
            <li><span>等级门槛</span><b>银卡 2000 · 金卡 5000 · 钻石 10000</b></li>
            <li><span>积分有效期</span><b>自然年结束后两年内有效</b></li>
            <li><span>兑换比例</span><b>100 积分 ≈ ¥1 房费抵扣（以商城标价为准）</b></li>
          </ul>
        </div>
      </div>
    </section>

    <!-- 编辑昵称弹窗 -->
    <div v-if="editing" class="modal-mask" @click.self="editing = false">
      <div class="modal card pad">
        <h3>修改昵称</h3>
        <div class="field" style="margin-top: 18px">
          <label>昵称</label>
          <input v-model="nameInput" class="input" maxlength="12" />
        </div>
        <div class="row" style="justify-content: flex-end">
          <button class="btn btn-ghost" @click="editing = false">取消</button>
          <button class="btn" @click="saveName">保存</button>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.profile-head {
  background: radial-gradient(circle at 20% 0%, #332e22 0%, #1a1a1c 60%, #141415 100%);
  color: #f7f1df;
  padding: 46px 0 40px;
}

.head-inner {
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.p-user {
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
}

.p-avatar {
  width: 66px;
  height: 66px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--gold), #8a6c1f);
  color: #1a1204;
  font-size: 26px;
  font-family: var(--serif);
  font-weight: 700;
  flex: none;
}

.p-meta h1 {
  font-family: var(--serif);
  font-size: 26px;
  font-weight: 600;
}

.p-meta p {
  color: rgba(247, 241, 223, 0.6);
  margin-top: 4px;
}

.level-tag {
  padding: 3px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid rgba(212, 175, 55, 0.5);
  color: var(--gold-light);
}

.lvl-钻石 {
  background: linear-gradient(135deg, var(--gold), var(--gold-dark));
  color: #1a1204;
  border-color: transparent;
}

.p-stats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 20px;
  padding-top: 26px;
  border-top: 1px solid rgba(255, 255, 255, 0.09);
}

.p-stats b {
  display: block;
  font-family: var(--serif);
  font-size: 26px;
  color: var(--gold-light);
}

.p-stats span {
  font-size: 12px;
  color: rgba(247, 241, 223, 0.55);
  letter-spacing: 0.06em;
}

.tabs {
  display: flex;
  gap: 6px;
  border-bottom: 1px solid var(--line);
  margin-bottom: 26px;
  overflow-x: auto;
}

.tab {
  padding: 12px 20px;
  background: transparent;
  border: none;
  border-bottom: 2px solid transparent;
  font-size: 14px;
  color: var(--muted);
  cursor: pointer;
  white-space: nowrap;
  transition: all 0.16s ease;
}

.tab:hover {
  color: var(--ink);
}

.tab.active {
  color: var(--ink);
  border-bottom-color: var(--gold);
  font-weight: 600;
}

.ov-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 20px;
  align-items: start;
}

.card-title {
  font-family: var(--serif);
  font-size: 17px;
  margin-bottom: 16px;
}

.progress {
  height: 8px;
  border-radius: 999px;
  background: #efede6;
  overflow: hidden;
  margin-top: 12px;
}

.progress span {
  display: block;
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gold), var(--gold-light));
}

.link-btn {
  background: transparent;
  border: none;
  color: var(--blue);
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}

.mini-orders,
.mini-coupons {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.mo,
.mc {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 12px;
  border-bottom: 1px dashed var(--line);
}

.mo:last-child,
.mc:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.mo b,
.mc b {
  font-size: 14px;
}

.mo-right {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 4px;
}

/* 订单 */
.order-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.order-card {
  padding: 20px 24px;
}

.oc-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 14px;
  border-bottom: 1px solid #f2f0ea;
}

.oc-body {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 0;
}

.oc-info h3 {
  font-family: var(--serif);
  font-size: 18px;
  margin-bottom: 4px;
}

.oc-price {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}

.oc-price b {
  font-family: var(--serif);
  font-size: 22px;
  color: var(--gold-dark);
}

.oc-foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 14px;
  border-top: 1px dashed var(--line);
}

/* 优惠券 */
.coupon-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px;
}

.coupon {
  display: flex;
  gap: 0;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--line);
  background: #fff;
}

.cp-left {
  width: 118px;
  flex: none;
  padding: 20px 14px;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 4px;
  background: linear-gradient(160deg, #fbf4df, #f3e6bd);
  border-right: 1px dashed #ddcf9f;
}

.cp-left b {
  font-family: var(--serif);
  font-size: 24px;
  color: var(--gold-dark);
}

.cp-left span {
  color: #8a7a4a;
  text-align: center;
}

.cp-right {
  padding: 18px;
  flex: 1;
  min-width: 0;
}

.cp-right b {
  font-size: 15px;
  display: block;
  margin-bottom: 6px;
}

.sec-title {
  font-family: var(--serif);
  font-size: 20px;
  margin-bottom: 18px;
}

/* 积分 */
.points-hero {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  margin-bottom: 30px;
  background: linear-gradient(135deg, #fffdf5, #f8f2df);
  border-color: #eee0b8;
}

.points-num {
  display: block;
  font-family: var(--serif);
  font-size: 44px;
  color: var(--gold-dark);
  line-height: 1.2;
  margin: 6px 0;
}

.rules {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}

.rules li {
  display: flex;
  justify-content: space-between;
  gap: 20px;
  padding: 14px 20px;
  border-bottom: 1px solid #f2f0ea;
  font-size: 13.5px;
}

.rules li:last-child {
  border-bottom: none;
}

.rules span {
  color: var(--muted);
  flex: none;
}

.rules b {
  font-weight: 500;
  text-align: right;
}

/* 弹窗 */
.modal-mask {
  position: fixed;
  inset: 0;
  background: rgba(20, 20, 22, 0.55);
  backdrop-filter: blur(4px);
  display: grid;
  place-items: center;
  z-index: 150;
  padding: 20px;
}

.modal {
  width: 100%;
  max-width: 380px;
}

.modal h3 {
  font-family: var(--serif);
  font-size: 20px;
}

@media (max-width: 960px) {
  .ov-grid {
    grid-template-columns: 1fr;
  }
  .coupon-grid {
    grid-template-columns: 1fr 1fr;
  }
  .p-stats {
    grid-template-columns: 1fr 1fr;
    gap: 16px;
  }
}

@media (max-width: 640px) {
  .coupon-grid {
    grid-template-columns: 1fr;
  }
  .oc-body {
    flex-direction: column;
    align-items: flex-start;
  }
  .oc-price {
    align-items: flex-start;
  }
}
</style>
