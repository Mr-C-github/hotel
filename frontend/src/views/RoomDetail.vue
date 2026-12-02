<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, roomById, money, daysBetween, today } from '../store'
import { img } from '../utils/img'
import { toast, toastError } from '../composables/useToast'

const route = useRoute()
const router = useRouter()

const room = computed(() => roomById(route.params.id))

const gallery = computed(() => {
  if (!room.value) return []
  const all = state.rooms.map((r) => r.img)
  const idx = all.indexOf(room.value.img)
  return [room.value.img, all[(idx + 1) % all.length], all[(idx + 2) % all.length]]
})

const activeImg = ref(0)

const checkIn = ref(String(route.query.in || today()))
const checkOut = ref(String(route.query.out || ''))
const guests = ref(2)

const nights = computed(() => daysBetween(checkIn.value, checkOut.value))
const total = computed(() => (room.value ? room.value.price * nights.value : 0))

const similar = computed(() => {
  if (!room.value) return []
  return state.rooms.filter((r) => r.id !== room.value.id && r.type === room.value.type).slice(0, 3)
})

const reviews = [
  { name: '旅行者_A', date: '2026-11-18', score: 5, text: '房间比图片还好看，采光很足，隔音也不错。' },
  { name: '出差党_B', date: '2026-11-02', score: 4, text: '办公桌够大，网速稳定，早餐 7 点就开了很贴心。' },
  { name: '亲子游_C', date: '2026-10-21', score: 5, text: '前台帮忙加了婴儿床，服务响应很快。' }
]

function book() {
  if (!nights.value) {
    toastError(new Error('请选择离店日期，且需晚于入住日期'))
    return
  }
  router.push({ path: '/booking/' + room.value.id, query: { in: checkIn.value, out: checkOut.value, guests: guests.value } })
}

function quick(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  checkIn.value = today()
  checkOut.value = d.toISOString().slice(0, 10)
  toast('已选择 ' + days + ' 晚行程')
}
</script>

<template>
  <div v-if="room">
    <section class="detail-head">
      <div class="container">
        <div class="crumb small">
          <RouterLink to="/">首页</RouterLink>
          <span>/</span>
          <RouterLink to="/rooms">客房预订</RouterLink>
          <span>/</span>
          <span class="muted">{{ room.name }}</span>
        </div>
      </div>
    </section>

    <section class="section-sm">
      <div class="container">
        <div class="detail-grid">
          <!-- 左：图片与信息 -->
          <div class="detail-main">
            <div class="gallery">
              <div class="gallery-main">
                <img :src="img(gallery[activeImg])" :alt="room.name" />
                <span class="g-score">★ {{ room.rating }} · {{ room.tags[0] }}</span>
              </div>
              <div class="gallery-thumbs">
                <button
                  v-for="(g, i) in gallery"
                  :key="g + i"
                  class="thumb"
                  :class="{ active: activeImg === i }"
                  @click="activeImg = i"
                >
                  <img :src="img(g)" alt="" />
                </button>
              </div>
            </div>

            <div class="info-block">
              <div class="between title-row">
                <div>
                  <div class="row">
                    <h1 class="room-title">{{ room.name }}</h1>
                    <span class="badge badge-blue">{{ room.type }}</span>
                  </div>
                  <p class="small muted meta">
                    {{ room.area }}㎡ · {{ room.bed }} · 可住 {{ room.capacity }} 人 · {{ room.floor }}
                  </p>
                </div>
                <div class="price-box">
                  <b>{{ money(room.price) }}</b><em>/晚</em>
                </div>
              </div>

              <div class="tags">
                <span v-for="t in room.tags" :key="t" class="badge badge-gold">{{ t }}</span>
                <span class="badge" :class="room.stock > 0 ? 'badge-green' : 'badge-red'">
                  {{ room.stock > 0 ? `剩余 ${room.stock} 间` : '已满房' }}
                </span>
              </div>

              <p class="desc">{{ room.desc }}</p>

              <h3 class="sub-title">房间设施</h3>
              <div class="amenities">
                <span v-for="a in room.amenities" :key="a" class="amenity">
                  <i>✓</i>{{ a }}
                </span>
              </div>

              <h3 class="sub-title">入住须知</h3>
              <ul class="policy">
                <li><span>入住时间</span><b>14:00 之后</b></li>
                <li><span>退房时间</span><b>12:00 之前</b></li>
                <li><span>取消政策</span><b>入住前 24 小时可免费取消</b></li>
                <li><span>儿童政策</span><b>1.2m 以下儿童不占床免费</b></li>
                <li><span>押金</span><b>¥300 / 间（可退）</b></li>
              </ul>

              <h3 class="sub-title">住客评价 <span class="muted small">（{{ reviews.length }} 条）</span></h3>
              <div class="reviews">
                <div v-for="rv in reviews" :key="rv.name" class="review">
                  <div class="rv-left">
                    <span class="avatar-sm">{{ rv.name.slice(0, 1) }}</span>
                  </div>
                  <div class="rv-body">
                    <div class="between">
                      <b>{{ rv.name }}</b>
                      <span class="small muted">{{ rv.date }}</span>
                    </div>
                    <div class="stars">★★★★★</div>
                    <p>{{ rv.text }}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          <!-- 右：预订卡 -->
          <aside class="booking-card card">
            <h3>预订此房型</h3>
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

            <div class="quick">
              <button class="chip" @click="quick(1)">1 晚</button>
              <button class="chip" @click="quick(2)">2 晚</button>
              <button class="chip" @click="quick(3)">3 晚</button>
            </div>

            <div class="summary">
              <div class="between">
                <span>{{ money(room.price) }} × {{ nights || 0 }} 晚</span>
                <b>{{ money(total) }}</b>
              </div>
              <div class="between small muted">
                <span>税费与服务费</span>
                <span>已包含</span>
              </div>
              <div class="between total-row">
                <span>合计</span>
                <b>{{ money(total) }}</b>
              </div>
            </div>

            <button class="btn btn-block" :disabled="room.stock <= 0" @click="book">
              {{ room.stock > 0 ? '立即预订' : '已满房' }}
            </button>
            <p class="small muted hint">预订即视为同意《入住条款》，入住前 24 小时可免费取消。</p>
          </aside>
        </div>

        <div v-if="similar.length" class="similar">
          <h3 class="sub-title">同类房型推荐</h3>
          <div class="grid grid-3">
            <RouterLink v-for="s in similar" :key="s.id" :to="'/rooms/' + s.id" class="sim-card">
              <img :src="img(s.img)" :alt="s.name" />
              <div class="sim-body">
                <div class="between">
                  <b>{{ s.name }}</b>
                  <span class="gold">{{ money(s.price) }}</span>
                </div>
                <span class="small muted">{{ s.area }}㎡ · 可住 {{ s.capacity }} 人</span>
              </div>
            </RouterLink>
          </div>
        </div>
      </div>
    </section>
  </div>

  <div v-else class="container section">
    <div class="empty">
      <div class="empty-icon">🔍</div>
      <p>房型不存在或已下架</p>
      <RouterLink to="/rooms" class="btn btn-ghost btn-sm" style="margin-top: 16px">返回房型列表</RouterLink>
    </div>
  </div>
</template>

<style scoped>
.detail-head {
  background: #1a1a1c;
  color: rgba(247, 241, 223, 0.7);
  padding: 16px 0;
}

.crumb {
  display: flex;
  gap: 8px;
  align-items: center;
}

.crumb a:hover {
  color: var(--gold);
}

.detail-grid {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 360px;
  gap: 32px;
  align-items: start;
}

.gallery-main {
  position: relative;
  border-radius: var(--radius-lg);
  overflow: hidden;
  aspect-ratio: 16 / 9;
  background: #eee;
}

.gallery-main img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.g-score {
  position: absolute;
  left: 16px;
  bottom: 16px;
  padding: 7px 14px;
  border-radius: 999px;
  background: rgba(26, 26, 26, 0.8);
  color: var(--gold-light);
  font-size: 13px;
  backdrop-filter: blur(8px);
}

.gallery-thumbs {
  display: flex;
  gap: 12px;
  margin-top: 12px;
}

.thumb {
  width: 110px;
  height: 72px;
  border-radius: 10px;
  overflow: hidden;
  border: 2px solid transparent;
  padding: 0;
  cursor: pointer;
  background: #eee;
  transition: border-color 0.18s ease;
}

.thumb.active {
  border-color: var(--gold);
}

.thumb img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.info-block {
  margin-top: 30px;
}

.room-title {
  font-family: var(--serif);
  font-size: clamp(24px, 3vw, 34px);
  font-weight: 600;
}

.title-row {
  align-items: flex-start;
  gap: 18px;
  flex-wrap: wrap;
}

.meta {
  margin-top: 8px;
}

.price-box b {
  font-family: var(--serif);
  font-size: 30px;
}

.price-box em {
  font-style: normal;
  font-size: 13px;
  color: var(--muted);
}

.tags {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
  margin: 20px 0;
}

.desc {
  font-size: 14.5px;
  line-height: 1.95;
  color: #4c463e;
}

.sub-title {
  font-family: var(--serif);
  font-size: 20px;
  margin: 34px 0 16px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--line);
  font-weight: 600;
}

.amenities {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 10px;
}

.amenity {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13.5px;
  color: #4c463e;
  padding: 8px 12px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: 9px;
}

.amenity i {
  font-style: normal;
  color: var(--green);
  font-weight: 700;
}

.policy {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
}

.policy li {
  display: flex;
  justify-content: space-between;
  padding: 12px 18px;
  border-bottom: 1px solid #f2f0ea;
  font-size: 13.5px;
}

.policy li:last-child {
  border-bottom: none;
}

.policy span {
  color: var(--muted);
}

.reviews {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.review {
  display: flex;
  gap: 14px;
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 18px;
}

.avatar-sm {
  width: 38px;
  height: 38px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--gold-light);
  font-weight: 700;
  flex: none;
}

.rv-body {
  flex: 1;
}

.rv-body b {
  font-size: 14px;
}

.stars {
  color: var(--gold);
  font-size: 13px;
  letter-spacing: 0.1em;
  margin: 4px 0 6px;
}

.rv-body p {
  font-size: 13.5px;
  line-height: 1.8;
  color: #55504a;
}

/* 预订卡 */
.booking-card {
  position: sticky;
  top: 92px;
  padding: 24px;
}

.booking-card h3 {
  font-family: var(--serif);
  font-size: 20px;
  margin-bottom: 18px;
}

.quick {
  display: flex;
  gap: 8px;
  margin: 4px 0 18px;
}

.quick .chip {
  flex: 1;
  text-align: center;
  padding: 7px 0;
}

.summary {
  border-top: 1px dashed var(--line);
  padding-top: 16px;
  margin-bottom: 18px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: 14px;
}

.total-row {
  border-top: 1px solid var(--line);
  padding-top: 12px;
  font-size: 16px;
}

.total-row b {
  font-family: var(--serif);
  font-size: 24px;
  color: var(--gold-dark);
}

.hint {
  margin-top: 12px;
  text-align: center;
  line-height: 1.7;
}

.similar {
  margin-top: 20px;
}

.sim-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
  transition: all 0.22s ease;
}

.sim-card:hover {
  transform: translateY(-4px);
  box-shadow: var(--shadow);
}

.sim-card img {
  width: 100%;
  aspect-ratio: 16 / 10;
  object-fit: cover;
}

.sim-body {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

@media (max-width: 960px) {
  .detail-grid {
    grid-template-columns: 1fr;
  }
  .booking-card {
    position: static;
  }
}
</style>
