<script setup>
import { ref, computed } from 'vue'
import { useRouter } from 'vue-router'
import { state, money, today } from '../store'
import { img } from '../utils/img'

const router = useRouter()

const checkIn = ref(today())
const checkOut = ref('')
const guests = ref(2)

const featured = computed(() => state.rooms.slice(0, 4))

const highlights = [
  { icon: '◆', title: '城市中心', desc: '步行 5 分钟直达地铁与商圈' },
  { icon: '☕', title: '全天候餐饮', desc: '自助早餐 · 下午茶 · 夜宵' },
  { icon: '♨', title: '私汤与泳池', desc: '恒温泳池与露天私汤庭院' },
  { icon: '🛎', title: '专属管家', desc: '7×24 小时一对一礼宾服务' }
]

const services = [
  { icon: '🛏', title: '精选客房', desc: '12 种房型，从城景大床到总统套房，满足商务、亲子与度假全场景。' },
  { icon: '📱', title: '在线预订', desc: '实时房态、秒级确认，支持改期与免费取消，全程线上办理。' },
  { icon: '💳', title: '会员积分', desc: '消费即积分，积分可兑换房费抵扣、下午茶与定制礼品。' },
  { icon: '🎁', title: '优惠券', desc: '满减、折扣、权益券定期发放，叠加会员价更划算。' },
  { icon: '🍽', title: '餐饮礼遇', desc: '全日制餐厅与行政酒廊，金卡以上会员享专属折扣。' },
  { icon: '🚗', title: '接送机', desc: '套房及以上房型享免费接送机，提前 24 小时预约。' }
]

const reviews = [
  { name: '张伟', level: '钻石会员', text: '江景房的日落确实值得，管家提前准备了生日蛋糕，细节很到位。', score: 5 },
  { name: '李娜', level: '金卡会员', text: '亲子房的帐篷孩子特别喜欢，早餐种类多，前台办理入住不到 3 分钟。', score: 5 },
  { name: '陈晨', level: '金卡会员', text: '行政套房的酒廊很安静，适合出差办公，网络稳定。', score: 4 }
]

function search() {
  router.push({
    path: '/rooms',
    query: { in: checkIn.value, out: checkOut.value, guests: guests.value }
  })
}
</script>

<template>
  <div>
    <!-- Hero -->
    <section class="hero">
      <img :src="img('hotel3.jpg')" class="hero-bg" alt="云顶大酒店" />
      <div class="hero-veil"></div>
      <div class="container hero-inner">
        <span class="eyebrow hero-eyebrow">YUNDING GRAND HOTEL · 杭州</span>
        <h1 class="hero-title rise">
          于城市之巅<br />
          <span class="gold-text">遇见一处安放身心的居所</span>
        </h1>
        <p class="hero-sub rise">
          12 种精心设计的房型，实时房态与在线预订，会员积分与专属礼遇，<br class="hide-sm" />
          让每一次入住都成为值得回味的旅程。
        </p>

        <div class="search-card rise">
          <div class="search-field">
            <label>入住日期</label>
            <input v-model="checkIn" type="date" class="input" />
          </div>
          <div class="search-field">
            <label>离店日期</label>
            <input v-model="checkOut" type="date" class="input" />
          </div>
          <div class="search-field">
            <label>入住人数</label>
            <select v-model.number="guests" class="select">
              <option :value="1">1 位成人</option>
              <option :value="2">2 位成人</option>
              <option :value="3">3 位成人</option>
              <option :value="4">4 位成人</option>
            </select>
          </div>
          <button class="btn btn-block search-btn" @click="search">查询空房</button>
        </div>

        <div class="hero-stats">
          <div><b>4.9</b><span>住客评分</span></div>
          <div class="divider"></div>
          <div><b>12</b><span>精选房型</span></div>
          <div class="divider"></div>
          <div><b>24h</b><span>管家服务</span></div>
          <div class="divider"></div>
          <div><b>98%</b><span>推荐入住</span></div>
        </div>
      </div>
    </section>

    <!-- 亮点 -->
    <section class="section-sm">
      <div class="container">
        <div class="grid grid-4 highlights">
          <div v-for="h in highlights" :key="h.title" class="highlight">
            <span class="hi-icon">{{ h.icon }}</span>
            <div>
              <h4>{{ h.title }}</h4>
              <p>{{ h.desc }}</p>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 精选房型 -->
    <section class="section">
      <div class="container">
        <div class="between head">
          <div>
            <span class="eyebrow">Featured Rooms</span>
            <h2 class="title">精选房型</h2>
            <p class="subtitle">每一间都由设计师亲手布置，从床品到香氛，只为一夜好眠。</p>
          </div>
          <RouterLink to="/rooms" class="btn btn-ghost">查看全部房型 →</RouterLink>
        </div>

        <div class="grid grid-4 room-grid">
          <RouterLink
            v-for="(r, i) in featured"
            :key="r.id"
            :to="'/rooms/' + r.id"
            class="room-card rise"
            :style="{ animationDelay: i * 60 + 'ms' }"
          >
            <div class="room-media">
              <img :src="img(r.img)" :alt="r.name" loading="lazy" />
              <span class="price-tag">{{ money(r.price) }}<em>/晚</em></span>
              <span class="score">★ {{ r.rating }}</span>
            </div>
            <div class="room-body">
              <h3>{{ r.name }}</h3>
              <p class="small muted">{{ r.area }}㎡ · {{ r.bed }} · 可住 {{ r.capacity }} 人</p>
              <div class="tags">
                <span v-for="t in r.tags" :key="t" class="badge">{{ t }}</span>
              </div>
            </div>
          </RouterLink>
        </div>
      </div>
    </section>

    <!-- 服务 -->
    <section class="section services-section">
      <div class="container">
        <div class="head center">
          <span class="eyebrow">Our Services</span>
          <h2 class="title">一站式酒店服务</h2>
          <p class="subtitle">从前台到客房，从餐饮到出行，每个环节都被认真设计。</p>
        </div>
        <div class="grid grid-3">
          <div v-for="(s, i) in services" :key="s.title" class="service-card rise" :style="{ animationDelay: i * 50 + 'ms' }">
            <span class="sv-icon">{{ s.icon }}</span>
            <h4>{{ s.title }}</h4>
            <p>{{ s.desc }}</p>
          </div>
        </div>
      </div>
    </section>

    <!-- 会员礼遇 -->
    <section class="section-sm">
      <div class="container">
        <div class="member-banner">
          <div class="mb-left">
            <span class="eyebrow light">Membership</span>
            <h2>加入云顶会员<br />解锁专属礼遇</h2>
            <p>消费 1 元 = 1 积分，积分可兑换房费抵扣、下午茶与定制礼品。银卡及以上会员享延迟退房与专属折扣。</p>
            <div class="row mb-actions">
              <RouterLink to="/login" class="btn">立即加入</RouterLink>
              <RouterLink to="/points" class="btn btn-ghost mb-ghost">逛逛积分商城</RouterLink>
            </div>
          </div>
          <div class="mb-right">
            <div class="level-card">
              <div class="lc-top">
                <span>云顶会员卡</span>
                <span class="lc-mark">Y</span>
              </div>
              <div class="lc-mid">YUNDING GRAND</div>
              <div class="lc-bot">
                <span>普通 · 银卡 · 金卡 · 钻石</span>
                <span>1 元 = 1 积分</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- 评价 -->
    <section class="section">
      <div class="container">
        <div class="head center">
          <span class="eyebrow">Guest Reviews</span>
          <h2 class="title">住客说</h2>
        </div>
        <div class="grid grid-3">
          <div v-for="r in reviews" :key="r.name" class="review-card">
            <div class="stars">{{ '★'.repeat(r.score) }}<span class="muted">{{ '★'.repeat(5 - r.score) }}</span></div>
            <p class="review-text">“{{ r.text }}”</p>
            <div class="review-user">
              <span class="avatar-sm">{{ r.name.slice(0, 1) }}</span>
              <div>
                <b>{{ r.name }}</b>
                <i>{{ r.level }}</i>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- CTA -->
    <section class="cta-section">
      <div class="container cta-inner">
        <div>
          <h2>准备好开启一段旅程了吗？</h2>
          <p>在线预订即享会员价，入住前 24 小时可免费取消。</p>
        </div>
        <RouterLink to="/rooms" class="btn cta-btn">立即预订客房</RouterLink>
      </div>
    </section>
  </div>
</template>

<style scoped>
.hero {
  position: relative;
  min-height: 640px;
  display: flex;
  align-items: center;
  overflow: hidden;
  color: #f7f1df;
}

.hero-bg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.04);
  animation: slowzoom 18s ease-out both;
}

@keyframes slowzoom {
  from {
    transform: scale(1.12);
  }
  to {
    transform: scale(1.04);
  }
}

.hero-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(100deg, rgba(14, 14, 16, 0.92) 0%, rgba(16, 16, 18, 0.72) 45%, rgba(20, 16, 8, 0.42) 100%);
}

.hero-inner {
  position: relative;
  padding-top: 72px;
  padding-bottom: 72px;
}

.hero-eyebrow {
  color: var(--gold-light);
  margin-bottom: 22px;
}

.hero-eyebrow::before {
  background: var(--gold);
}

.hero-title {
  font-family: var(--serif);
  font-size: clamp(32px, 5vw, 60px);
  line-height: 1.22;
  font-weight: 600;
  letter-spacing: 0.01em;
}

.gold-text {
  color: var(--gold-light);
}

.hero-sub {
  margin-top: 22px;
  font-size: 15px;
  line-height: 1.9;
  color: rgba(247, 241, 223, 0.72);
  max-width: 640px;
}

.search-card {
  margin-top: 38px;
  display: grid;
  grid-template-columns: 1fr 1fr 1fr auto;
  gap: 14px;
  align-items: end;
  padding: 18px;
  border-radius: var(--radius-lg);
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(16px);
  max-width: 860px;
  animation-delay: 0.15s;
}

.search-field label {
  display: block;
  font-size: 11px;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: rgba(247, 241, 223, 0.7);
  margin-bottom: 7px;
}

.search-field .input,
.search-field .select {
  background: rgba(255, 255, 255, 0.94);
  border: none;
  color: #232323;
}

.search-btn {
  height: 46px;
  padding: 0 30px;
}

.hero-stats {
  display: flex;
  align-items: center;
  gap: 28px;
  margin-top: 42px;
  flex-wrap: wrap;
}

.hero-stats b {
  font-family: var(--serif);
  font-size: 28px;
  color: var(--gold-light);
  letter-spacing: 0.02em;
}

.hero-stats span {
  display: block;
  font-size: 12px;
  color: rgba(247, 241, 223, 0.6);
  letter-spacing: 0.08em;
}

.hero-stats .divider {
  width: 1px;
  height: 30px;
  background: rgba(255, 255, 255, 0.16);
}

/* 亮点 */
.highlights {
  padding: 10px 0;
}

.highlight {
  display: flex;
  gap: 14px;
  align-items: flex-start;
}

.hi-icon {
  width: 42px;
  height: 42px;
  flex: none;
  border-radius: 12px;
  display: grid;
  place-items: center;
  background: #fff;
  border: 1px solid var(--line);
  color: var(--gold-dark);
  font-size: 17px;
  box-shadow: var(--shadow-sm);
}

.highlight h4 {
  font-size: 15px;
  margin-bottom: 2px;
}

.highlight p {
  font-size: 13px;
  color: var(--muted);
}

/* 房型卡 */
.head {
  margin-bottom: 38px;
  align-items: flex-end;
  flex-wrap: wrap;
  gap: 20px;
}

.head.center {
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
}

.room-card {
  background: #fff;
  border-radius: var(--radius);
  overflow: hidden;
  border: 1px solid var(--line);
  box-shadow: var(--shadow-sm);
  transition: transform 0.24s ease, box-shadow 0.24s ease;
}

.room-card:hover {
  transform: translateY(-6px);
  box-shadow: var(--shadow);
}

.room-media {
  position: relative;
  aspect-ratio: 4 / 3;
  overflow: hidden;
  background: #eee;
}

.room-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}

.room-card:hover .room-media img {
  transform: scale(1.06);
}

.price-tag {
  position: absolute;
  left: 12px;
  bottom: 12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: rgba(26, 26, 26, 0.82);
  color: var(--gold-light);
  font-weight: 700;
  font-size: 15px;
  backdrop-filter: blur(6px);
}

.price-tag em {
  font-style: normal;
  font-size: 11px;
  color: rgba(247, 241, 223, 0.6);
  margin-left: 2px;
}

.score {
  position: absolute;
  right: 12px;
  top: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  font-size: 12px;
  font-weight: 700;
  color: var(--gold-dark);
}

.room-body {
  padding: 18px;
}

.room-body h3 {
  font-family: var(--serif);
  font-size: 18px;
  margin-bottom: 6px;
}

.tags {
  display: flex;
  gap: 6px;
  flex-wrap: wrap;
  margin-top: 12px;
}

.tags .badge {
  background: #f7f5ef;
  color: #6b6355;
  font-weight: 500;
}

/* 服务 */
.services-section {
  background: linear-gradient(180deg, #fff 0%, #f6f5f2 100%);
}

.service-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 28px;
  transition: all 0.24s ease;
}

.service-card:hover {
  border-color: rgba(212, 175, 55, 0.5);
  box-shadow: var(--shadow);
  transform: translateY(-3px);
}

.sv-icon {
  font-size: 24px;
  display: block;
  margin-bottom: 14px;
}

.service-card h4 {
  font-size: 16px;
  margin-bottom: 8px;
}

.service-card p {
  font-size: 13.5px;
  color: var(--muted);
  line-height: 1.8;
}

/* 会员 */
.member-banner {
  display: grid;
  grid-template-columns: 1.15fr 1fr;
  gap: 40px;
  align-items: center;
  padding: 52px;
  border-radius: var(--radius-lg);
  background: radial-gradient(circle at 80% 20%, #3a3427 0%, #1a1a1c 55%, #141415 100%);
  color: #f7f1df;
  overflow: hidden;
  position: relative;
}

.member-banner::after {
  content: '';
  position: absolute;
  right: -80px;
  top: -80px;
  width: 320px;
  height: 320px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(212, 175, 55, 0.22), transparent 70%);
}

.eyebrow.light {
  color: var(--gold-light);
}

.mb-left h2 {
  font-family: var(--serif);
  font-size: clamp(24px, 3vw, 36px);
  line-height: 1.35;
  margin: 16px 0;
  font-weight: 600;
}

.mb-left p {
  font-size: 14px;
  line-height: 1.9;
  color: rgba(247, 241, 223, 0.68);
  max-width: 460px;
}

.mb-actions {
  margin-top: 28px;
}

.mb-ghost {
  border-color: rgba(247, 241, 223, 0.28);
  color: #f7f1df;
}

.mb-ghost:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(212, 175, 55, 0.6);
}

.level-card {
  position: relative;
  z-index: 1;
  border-radius: 20px;
  padding: 26px;
  min-height: 200px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background: linear-gradient(135deg, #d9bb63 0%, #b5922f 45%, #8a6c1f 100%);
  color: #21180a;
  box-shadow: 0 24px 50px rgba(0, 0, 0, 0.35);
  transform: rotate(-2deg);
}

.lc-top {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  font-weight: 700;
}

.lc-mark {
  width: 30px;
  height: 30px;
  border-radius: 8px;
  background: rgba(33, 24, 10, 0.85);
  color: var(--gold-light);
  display: grid;
  place-items: center;
  font-family: var(--serif);
  font-size: 16px;
}

.lc-mid {
  font-family: var(--serif);
  font-size: 22px;
  letter-spacing: 0.16em;
}

.lc-bot {
  display: flex;
  justify-content: space-between;
  font-size: 11px;
  opacity: 0.75;
}

/* 评价 */
.review-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 26px;
}

.stars {
  color: var(--gold);
  letter-spacing: 0.1em;
  margin-bottom: 14px;
}

.stars .muted {
  color: #dedad0;
}

.review-text {
  font-size: 14px;
  line-height: 1.9;
  color: #45403a;
  min-height: 84px;
}

.review-user {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 18px;
  padding-top: 18px;
  border-top: 1px dashed var(--line);
}

.avatar-sm {
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--gold-light);
  font-weight: 700;
}

.review-user b {
  display: block;
  font-size: 14px;
}

.review-user i {
  font-style: normal;
  font-size: 11px;
  color: var(--gold-dark);
}

/* CTA */
.cta-section {
  background: var(--ink);
  color: #f7f1df;
  padding: 56px 0;
}

.cta-inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 24px;
  flex-wrap: wrap;
}

.cta-inner h2 {
  font-family: var(--serif);
  font-size: clamp(22px, 2.6vw, 32px);
  font-weight: 600;
}

.cta-inner p {
  color: rgba(247, 241, 223, 0.6);
  font-size: 14px;
  margin-top: 8px;
}

.cta-btn {
  padding: 14px 32px;
}

@media (max-width: 960px) {
  .search-card {
    grid-template-columns: 1fr 1fr;
  }
  .search-btn {
    grid-column: span 2;
  }
  .member-banner {
    grid-template-columns: 1fr;
    padding: 34px;
  }
}

@media (max-width: 640px) {
  .hero {
    min-height: 560px;
  }
  .hero-inner {
    padding-top: 44px;
    padding-bottom: 48px;
  }
  .search-card {
    grid-template-columns: 1fr;
  }
  .search-btn {
    grid-column: auto;
  }
  .hero-stats {
    gap: 18px;
  }
  .hero-stats b {
    font-size: 22px;
  }
  .hide-sm {
    display: none;
  }
  .member-banner {
    padding: 26px;
  }
}
</style>
