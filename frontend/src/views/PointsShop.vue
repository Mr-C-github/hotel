<script setup>
import { ref, computed } from 'vue'
import { state, currentMember, redeemProduct, money } from '../store'
import { img } from '../utils/img'
import { toast, toastError } from '../composables/useToast'

const member = currentMember
const sort = ref('default')

const records = computed(() =>
  (state.redemptions || []).map((r) => ({
    id: r.id,
    name: r.product_name || r.name || '礼品',
    points: r.points,
    time: r.created_at || r.time || ''
  }))
)

const products = computed(() => {
  let arr = state.products.slice()
  if (sort.value === 'points-asc') arr.sort((a, b) => a.points - b.points)
  if (sort.value === 'points-desc') arr.sort((a, b) => b.points - a.points)
  return arr
})

const available = computed(() => (member.value ? member.value.points : 0))

async function redeem(p) {
  try {
    await redeemProduct(p.id)
    toast('兑换成功：' + p.name)
  } catch (e) {
    toastError(e)
  }
}
</script>

<template>
  <div>
    <section class="points-head">
      <div class="container points-inner">
        <div>
          <span class="eyebrow light">Points Mall</span>
          <h1 class="title">积分商城</h1>
          <p class="subtitle light">用每一次入住积累的积分，兑换属于你的小确幸。</p>
        </div>
        <div class="balance-card">
          <template v-if="member">
            <p class="small">可用积分</p>
            <b>{{ available.toLocaleString() }}</b>
            <span class="small">{{ member.level }}会员 · 1 元 = 1 积分</span>
          </template>
          <template v-else>
            <p class="small">登录后查看积分</p>
            <RouterLink to="/login" class="btn btn-sm" style="margin-top: 10px">立即登录</RouterLink>
          </template>
        </div>
      </div>
    </section>

    <section class="section-sm">
      <div class="container">
        <div class="between toolbar">
          <div class="filters">
            <button class="chip" :class="{ active: sort === 'default' }" @click="sort = 'default'">推荐</button>
            <button class="chip" :class="{ active: sort === 'points-asc' }" @click="sort = 'points-asc'">积分从低到高</button>
            <button class="chip" :class="{ active: sort === 'points-desc' }" @click="sort = 'points-desc'">积分从高到低</button>
          </div>
          <span class="small muted">共 {{ products.length }} 件礼品</span>
        </div>

        <div class="grid grid-4">
          <article v-for="p in products" :key="p.id" class="product-card">
            <div class="p-media">
              <img :src="img(p.img)" :alt="p.name" loading="lazy" />
              <span v-if="p.status !== '上架'" class="off-mask">已下架</span>
            </div>
            <div class="p-body">
              <h3>{{ p.name }}</h3>
              <div class="between">
                <span class="p-points">{{ p.points.toLocaleString() }} <em>积分</em></span>
                <span class="small muted">库存 {{ p.stock }}</span>
              </div>
              <button
                class="btn btn-block btn-sm"
                :disabled="p.status !== '上架' || p.stock <= 0 || (member && available < p.points)"
                @click="redeem(p)"
              >
                {{ p.status !== '上架' ? '已下架' : p.stock <= 0 ? '已兑完' : !member ? '登录后兑换' : available < p.points ? '积分不足' : '立即兑换' }}
              </button>
            </div>
          </article>
        </div>

        <div class="grid grid-2" style="margin-top: 46px">
          <div class="card pad">
            <h3 class="sec-title">兑换规则</h3>
            <ul class="rules">
              <li><span>1 元消费</span><b>累计 1 积分，退房后 T+1 到账</b></li>
              <li><span>积分门槛</span><b>银卡 2000 / 金卡 5000 / 钻石 10000</b></li>
              <li><span>实物礼品</span><b>兑换后 3 个工作日内寄出，包邮</b></li>
              <li><span>券类礼品</span><b>兑换后自动发放至会员中心，90 天内有效</b></li>
            </ul>
          </div>
          <div class="card pad">
            <h3 class="sec-title">我的兑换记录</h3>
            <div v-if="records.length" class="records">
              <div v-for="r in records" :key="r.id" class="rec">
                <div>
                  <b>{{ r.name }}</b>
                  <p class="small muted">{{ r.time }}</p>
                </div>
                <span class="rec-points">-{{ r.points }}</span>
              </div>
            </div>
            <p v-else class="small muted">还没有兑换记录，挑一件心仪的礼品吧。</p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.points-head {
  background: radial-gradient(circle at 85% 10%, #3b3425 0%, #1a1a1c 55%, #141415 100%);
  color: #f7f1df;
  padding: 56px 0;
}

.points-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 30px;
  flex-wrap: wrap;
}

.points-head .title {
  color: #f7f1df;
  margin-top: 14px;
}

.subtitle.light {
  color: rgba(247, 241, 223, 0.62);
}

.balance-card {
  padding: 22px 30px;
  border-radius: 18px;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(212, 175, 55, 0.4);
  min-width: 230px;
}

.balance-card b {
  display: block;
  font-family: var(--serif);
  font-size: 40px;
  color: var(--gold-light);
  line-height: 1.2;
  margin: 6px 0;
}

.balance-card span {
  color: rgba(247, 241, 223, 0.6);
}

.toolbar {
  margin-bottom: 24px;
  flex-wrap: wrap;
  gap: 16px;
}

.product-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
  transition: all 0.22s ease;
  display: flex;
  flex-direction: column;
}

.product-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow);
}

.p-media {
  position: relative;
  aspect-ratio: 4 / 3;
  background: #eee;
  overflow: hidden;
}

.p-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.off-mask {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(26, 26, 26, 0.55);
  color: #fff;
  font-size: 14px;
  letter-spacing: 0.16em;
}

.p-body {
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  flex: 1;
}

.p-body h3 {
  font-size: 15px;
  font-weight: 600;
}

.p-points {
  font-family: var(--serif);
  font-size: 20px;
  color: var(--gold-dark);
  font-weight: 700;
}

.p-points em {
  font-style: normal;
  font-size: 11px;
  color: var(--muted);
  font-weight: 400;
}

.sec-title {
  font-family: var(--serif);
  font-size: 19px;
  margin-bottom: 16px;
}

.rules li {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  padding: 11px 0;
  border-bottom: 1px dashed var(--line);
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

.records {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.rec {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding-bottom: 10px;
  border-bottom: 1px dashed var(--line);
}

.rec:last-child {
  border-bottom: none;
  padding-bottom: 0;
}

.rec b {
  font-size: 14px;
}

.rec-points {
  color: var(--red);
  font-weight: 700;
  font-family: var(--serif);
  font-size: 17px;
}

@media (max-width: 640px) {
  .points-head {
    padding: 40px 0;
  }
  .balance-card {
    width: 100%;
  }
}
</style>
