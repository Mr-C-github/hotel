<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, money, daysBetween, today } from '../store'
import { img } from '../utils/img'

const route = useRoute()
const router = useRouter()

const types = ['全部', '大床房', '双床房', '套房', '家庭房', '特色房', '别墅']
const activeType = ref('全部')
const sort = ref('recommend')
const maxPrice = ref(4000)
const keyword = ref('')
const onlyAvailable = ref(false)

const checkIn = ref(today())
const checkOut = ref('')

onMounted(() => {
  if (route.query.type) activeType.value = String(route.query.type)
  if (route.query.in) checkIn.value = String(route.query.in)
  if (route.query.out) checkOut.value = String(route.query.out)
})

const nights = computed(() => daysBetween(checkIn.value, checkOut.value))

const list = computed(() => {
  let arr = state.rooms.filter((r) => {
    if (activeType.value !== '全部' && r.type !== activeType.value) return false
    if (r.price > maxPrice.value) return false
    if (onlyAvailable.value && r.stock <= 0) return false
    if (keyword.value && !(r.name + r.type + r.desc).includes(keyword.value)) return false
    return true
  })
  if (sort.value === 'price-asc') arr = arr.slice().sort((a, b) => a.price - b.price)
  if (sort.value === 'price-desc') arr = arr.slice().sort((a, b) => b.price - a.price)
  if (sort.value === 'rating') arr = arr.slice().sort((a, b) => b.rating - a.rating)
  return arr
})

function reset() {
  activeType.value = '全部'
  sort.value = 'recommend'
  maxPrice.value = 4000
  keyword.value = ''
  onlyAvailable.value = false
}

function toDetail(r) {
  router.push({ path: '/rooms/' + r.id, query: { in: checkIn.value, out: checkOut.value } })
}
</script>

<template>
  <div>
    <section class="page-head">
      <div class="container">
        <span class="eyebrow">Rooms &amp; Suites</span>
        <h1 class="title">客房与套房</h1>
        <p class="subtitle">12 种房型满足不同出行场景，实时房态、即时确认。</p>
      </div>
    </section>

    <section class="section-sm">
      <div class="container">
        <!-- 搜索条 -->
        <div class="search-bar card pad">
          <div class="sb-field">
            <label>入住</label>
            <input v-model="checkIn" type="date" class="input" />
          </div>
          <div class="sb-field">
            <label>离店</label>
            <input v-model="checkOut" type="date" class="input" />
          </div>
          <div class="sb-field grow">
            <label>关键词</label>
            <input v-model="keyword" class="input" placeholder="搜索房型名称，如「江景」" />
          </div>
          <div class="sb-info">
            <span v-if="nights" class="badge badge-gold">{{ nights }} 晚</span>
            <span v-else class="small muted">选择日期可查看总价</span>
          </div>
        </div>

        <div class="toolbar">
          <div class="filters">
            <button
              v-for="t in types"
              :key="t"
              class="chip"
              :class="{ active: activeType === t }"
              @click="activeType = t"
            >
              {{ t }}
            </button>
          </div>
          <div class="toolbar-right">
            <label class="check">
              <input v-model="onlyAvailable" type="checkbox" />
              仅看有房
            </label>
            <select v-model="sort" class="select sort-select">
              <option value="recommend">推荐排序</option>
              <option value="price-asc">价格从低到高</option>
              <option value="price-desc">价格从高到低</option>
              <option value="rating">评分优先</option>
            </select>
          </div>
        </div>

        <div class="price-range">
          <span class="small muted">价格上限：{{ money(maxPrice) }}</span>
          <input v-model.number="maxPrice" type="range" min="500" max="4000" step="100" class="range" />
          <button class="link-btn" @click="reset">重置筛选</button>
        </div>

        <p class="result-count small muted">共 {{ list.length }} 个房型</p>

        <div v-if="list.length" class="grid grid-3 room-grid">
          <article v-for="(r, i) in list" :key="r.id" class="room-card rise" :style="{ animationDelay: i * 45 + 'ms' }">
            <div class="room-media" @click="toDetail(r)">
              <img :src="img(r.img)" :alt="r.name" loading="lazy" />
              <span class="score">★ {{ r.rating }}</span>
              <span v-if="r.stock <= 0" class="sold-out">已满房</span>
            </div>
            <div class="room-body">
              <div class="between">
                <h3>{{ r.name }}</h3>
                <span class="badge badge-blue">{{ r.type }}</span>
              </div>
              <p class="small muted meta">{{ r.area }}㎡ · {{ r.bed }} · 可住 {{ r.capacity }} 人 · {{ r.floor }}</p>
              <p class="desc">{{ r.desc }}</p>
              <div class="tags">
                <span v-for="t in r.tags" :key="t" class="badge">{{ t }}</span>
              </div>
              <div class="room-foot">
                <div class="price">
                  <b>{{ money(r.price) }}</b><em>/晚</em>
                  <span v-if="nights" class="small muted total">共 {{ money(r.price * nights) }}</span>
                </div>
                <div class="row">
                  <button class="btn btn-ghost btn-sm" @click="toDetail(r)">详情</button>
                  <button class="btn btn-sm" :disabled="r.stock <= 0" @click="router.push({ path: '/booking/' + r.id, query: { in: checkIn, out: checkOut } })">
                    {{ r.stock > 0 ? '预订' : '满房' }}
                  </button>
                </div>
              </div>
              <p class="stock small" :class="{ low: r.stock <= 5 }">
                {{ r.stock > 0 ? `剩余 ${r.stock} 间` : '暂时无房，可关注放房通知' }}
              </p>
            </div>
          </article>
        </div>

        <div v-else class="empty">
          <div class="empty-icon">🏨</div>
          <p>没有符合条件的房型，试试放宽筛选条件</p>
          <button class="btn btn-ghost btn-sm" style="margin-top: 16px" @click="reset">重置筛选</button>
        </div>
      </div>
    </section>
  </div>
</template>

<style scoped>
.page-head {
  padding: 60px 0 10px;
  background: linear-gradient(180deg, #1a1a1c 0%, #23232a 100%);
  color: #f7f1df;
  padding-bottom: 50px;
}

.page-head .title {
  color: #f7f1df;
  margin-top: 14px;
}

.page-head .subtitle {
  color: rgba(247, 241, 223, 0.62);
}

.page-head .eyebrow {
  color: var(--gold-light);
}

.search-bar {
  display: flex;
  gap: 16px;
  align-items: flex-end;
  flex-wrap: wrap;
  margin-top: -90px;
  position: relative;
  z-index: 2;
  box-shadow: var(--shadow);
}

.sb-field {
  display: flex;
  flex-direction: column;
  gap: 7px;
  min-width: 160px;
}

.sb-field.grow {
  flex: 1;
  min-width: 220px;
}

.sb-field label {
  font-size: 12px;
  font-weight: 600;
  color: #4a463f;
}

.sb-info {
  padding-bottom: 12px;
}

.toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  margin: 28px 0 14px;
  flex-wrap: wrap;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 14px;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 13px;
  color: #4a463f;
  cursor: pointer;
  user-select: none;
}

.sort-select {
  width: auto;
  padding: 8px 12px;
  border-radius: 999px;
  font-size: 13px;
}

.price-range {
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.range {
  flex: 1;
  max-width: 280px;
  accent-color: var(--gold);
}

.link-btn {
  background: transparent;
  border: none;
  color: var(--blue);
  font-size: 13px;
  cursor: pointer;
  padding: 0;
}

.link-btn:hover {
  text-decoration: underline;
}

.result-count {
  margin-bottom: 18px;
}

.room-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: var(--shadow-sm);
  display: flex;
  flex-direction: column;
  transition: transform 0.24s ease, box-shadow 0.24s ease;
}

.room-card:hover {
  transform: translateY(-5px);
  box-shadow: var(--shadow);
}

.room-media {
  position: relative;
  aspect-ratio: 16 / 11;
  overflow: hidden;
  cursor: pointer;
  background: #eee;
}

.room-media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transition: transform 0.6s ease;
}

.room-card:hover .room-media img {
  transform: scale(1.05);
}

.score {
  position: absolute;
  right: 12px;
  top: 12px;
  padding: 4px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.94);
  font-size: 12px;
  font-weight: 700;
  color: var(--gold-dark);
}

.sold-out {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  background: rgba(26, 26, 26, 0.6);
  color: #fff;
  font-size: 16px;
  letter-spacing: 0.2em;
  font-weight: 600;
}

.room-body {
  padding: 20px;
  display: flex;
  flex-direction: column;
  flex: 1;
}

.room-body h3 {
  font-family: var(--serif);
  font-size: 19px;
}

.meta {
  margin-top: 6px;
}

.desc {
  font-size: 13px;
  color: #5d574e;
  line-height: 1.8;
  margin-top: 10px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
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

.room-foot {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  margin-top: auto;
  padding-top: 18px;
}

.price b {
  font-size: 22px;
  color: var(--ink);
  font-family: var(--serif);
}

.price em {
  font-style: normal;
  font-size: 12px;
  color: var(--muted);
  margin-left: 2px;
}

.total {
  display: block;
  margin-top: 2px;
}

.stock {
  margin-top: 10px;
  color: var(--green);
}

.stock.low {
  color: var(--orange);
}

@media (max-width: 960px) {
  .search-bar {
    margin-top: -60px;
  }
}

@media (max-width: 640px) {
  .search-bar {
    margin-top: -40px;
    padding: 16px;
  }
  .sb-field {
    min-width: 100%;
  }
}
</style>
