<script setup>
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { stats, revenueTrend, typeShare, money, state } from '../../store'

const router = useRouter()

const maxTrend = computed(() => Math.max(...revenueTrend.value.map((t) => t.value)))
const maxShare = computed(() => Math.max(1, ...typeShare.value.map((t) => t.value)))

const cards = computed(() => [
  { label: '累计营收', value: money(stats.value.revenue), delta: '+12.4%', up: true, icon: '💰' },
  { label: '订单总数', value: stats.value.orderCount, delta: '+8.1%', up: true, icon: '📋' },
  { label: '会员总数', value: stats.value.memberCount, delta: '+3 位', up: true, icon: '👥' },
  { label: '平均房价', value: money(stats.value.avgPrice), delta: '-1.2%', up: false, icon: '🏷' }
])

const recent = computed(() => state.orders.slice(0, 6))

const statusClass = (s) => ({
  'badge-green': s === '已完成',
  'badge-blue': s === '已入住',
  'badge-orange': s === '待入住',
  'badge-red': s === '已取消'
})
</script>

<template>
  <div>
    <div class="stat-grid">
      <div v-for="c in cards" :key="c.label" class="stat-card">
        <div class="sc-top">
          <span class="sc-label">{{ c.label }}</span>
          <span class="sc-icon">{{ c.icon }}</span>
        </div>
        <b class="sc-value">{{ c.value }}</b>
        <span class="sc-delta" :class="c.up ? 'up' : 'down'">
          {{ c.up ? '↑' : '↓' }} {{ c.delta }}
          <em>较上周</em>
        </span>
      </div>
    </div>

    <div class="chart-grid">
      <div class="panel">
        <div class="between panel-head">
          <div>
            <h3>本周营收趋势</h3>
            <p class="small muted">按自然日统计的营收金额</p>
          </div>
          <span class="badge badge-gold">周营收 {{ money(revenueTrend.reduce((s, t) => s + t.value, 0)) }}</span>
        </div>
        <div class="bar-chart">
          <div v-for="t in revenueTrend" :key="t.label" class="bar-col">
            <span class="bar-value">{{ (t.value / 1000).toFixed(1) }}k</span>
            <div class="bar-track">
              <div class="bar" :style="{ height: Math.max(6, (t.value / maxTrend) * 100) + '%' }"></div>
            </div>
            <span class="bar-label">{{ t.label }}</span>
          </div>
        </div>
      </div>

      <div class="panel">
        <div class="panel-head">
          <h3>热门房型占比</h3>
          <p class="small muted">按订单量统计 TOP 5</p>
        </div>
        <div class="share-list">
          <div v-for="s in typeShare" :key="s.name" class="share-item">
            <div class="between small">
              <span>{{ s.name }}</span>
              <b>{{ s.value }} 单</b>
            </div>
            <div class="share-track">
              <div class="share-bar" :style="{ width: (s.value / maxShare) * 100 + '%' }"></div>
            </div>
          </div>
          <p v-if="!typeShare.length" class="small muted">暂无订单数据</p>
        </div>
      </div>
    </div>

    <div class="panel">
      <div class="between panel-head">
        <div>
          <h3>最新订单</h3>
          <p class="small muted">实时更新的预订记录</p>
        </div>
        <button class="btn btn-ghost btn-sm" @click="router.push('/admin/orders')">查看全部 →</button>
      </div>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>订单号</th>
              <th>会员</th>
              <th>房型</th>
              <th>入住 / 离店</th>
              <th>晚数</th>
              <th>金额</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="o in recent" :key="o.id">
              <td class="mono">{{ o.id }}</td>
              <td>{{ o.member }}</td>
              <td>{{ o.roomName }}</td>
              <td class="small">{{ o.checkIn }} → {{ o.checkOut }}</td>
              <td>{{ o.nights }}</td>
              <td class="amount">{{ money(o.amount) }}</td>
              <td><span class="badge" :class="statusClass(o.status)">{{ o.status }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <div class="grid grid-3 bottom-cards">
      <div class="panel mini">
        <h3>待办事项</h3>
        <ul class="todo">
          <li><span class="dot orange"></span>待入住订单 {{ stats.pending }} 笔，请提前排房</li>
          <li><span class="dot green"></span>今日退房 2 间，注意查房</li>
            <li><span class="dot blue"></span>优惠券「{{ state.coupons[0] ? state.coupons[0].name : '暂无' }}」库存充足</li>
          <li><span class="dot gold"></span>积分商品 {{ state.products.filter(p => p.stock < 50).length }} 件库存偏低</li>
        </ul>
      </div>
      <div class="panel mini">
        <h3>入住率</h3>
        <div class="gauge">
          <div class="gauge-ring" :style="{ '--p': stats.occupancy }">
            <span>{{ stats.occupancy }}%</span>
          </div>
        </div>
        <p class="small muted" style="text-align: center; margin-top: 10px">当前在住 / 总房量</p>
      </div>
      <div class="panel mini">
        <h3>会员等级分布</h3>
        <ul class="levels">
          <li v-for="lv in ['钻石', '金卡', '银卡', '普通']" :key="lv">
            <span>{{ lv }}</span>
            <div class="lv-track">
              <div
                class="lv-bar"
                :style="{ width: (state.members.filter(m => m.level === lv).length / state.members.length) * 100 + '%' }"
              ></div>
            </div>
            <b>{{ state.members.filter((m) => m.level === lv).length }}</b>
          </li>
        </ul>
      </div>
    </div>
  </div>
</template>

<style scoped>
.stat-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 18px;
  margin-bottom: 20px;
}

.stat-card {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 20px 22px;
  box-shadow: var(--shadow-sm);
}

.sc-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.sc-label {
  font-size: 13px;
  color: var(--muted);
}

.sc-icon {
  width: 34px;
  height: 34px;
  border-radius: 9px;
  display: grid;
  place-items: center;
  background: #f8f5ea;
  font-size: 15px;
}

.sc-value {
  display: block;
  font-family: var(--serif);
  font-size: 27px;
  line-height: 1.2;
  color: var(--ink);
}

.sc-delta {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  margin-top: 8px;
  font-weight: 600;
}

.sc-delta em {
  font-style: normal;
  color: var(--muted);
  font-weight: 400;
}

.sc-delta.up {
  color: var(--green);
}

.sc-delta.down {
  color: var(--red);
}

.chart-grid {
  display: grid;
  grid-template-columns: 1.55fr 1fr;
  gap: 18px;
  margin-bottom: 20px;
}

.panel {
  background: #fff;
  border: 1px solid var(--line);
  border-radius: var(--radius);
  padding: 22px;
  box-shadow: var(--shadow-sm);
}

.panel-head {
  margin-bottom: 20px;
  align-items: flex-start;
  flex-wrap: wrap;
  gap: 12px;
}

.panel h3 {
  font-family: var(--serif);
  font-size: 17px;
  font-weight: 600;
  margin-bottom: 2px;
}

.bar-chart {
  display: flex;
  align-items: flex-end;
  gap: 14px;
  height: 210px;
  padding-top: 16px;
}

.bar-col {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  height: 100%;
}

.bar-value {
  font-size: 11px;
  color: var(--muted);
}

.bar-track {
  flex: 1;
  width: 100%;
  display: flex;
  align-items: flex-end;
  background: #faf8f2;
  border-radius: 8px;
  overflow: hidden;
}

.bar {
  width: 100%;
  border-radius: 8px 8px 2px 2px;
  background: linear-gradient(180deg, var(--gold-light), var(--gold));
  transition: height 0.5s ease;
}

.bar-col:nth-child(6) .bar,
.bar-col:nth-child(7) .bar {
  background: linear-gradient(180deg, #6d8fc4, var(--blue));
}

.bar-label {
  font-size: 12px;
  color: var(--muted);
}

.share-list {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.share-track {
  height: 9px;
  border-radius: 999px;
  background: #f3f1ea;
  margin-top: 7px;
  overflow: hidden;
}

.share-bar {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gold), var(--gold-light));
}

.share-item:nth-child(2n) .share-bar {
  background: linear-gradient(90deg, var(--blue), #6d8fc4);
}

.mono {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12.5px;
  color: #6b6355;
}

.amount {
  font-weight: 700;
  color: var(--gold-dark);
}

.bottom-cards {
  margin-top: 20px;
}

.panel.mini h3 {
  margin-bottom: 16px;
}

.todo li {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  font-size: 13.5px;
  color: #4f4a43;
  padding: 7px 0;
}

.dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  margin-top: 7px;
  flex: none;
}

.dot.orange {
  background: var(--orange);
}
.dot.green {
  background: var(--green);
}
.dot.blue {
  background: var(--blue);
}
.dot.gold {
  background: var(--gold);
}

.gauge {
  display: grid;
  place-items: center;
  padding: 8px 0 2px;
}

.gauge-ring {
  width: 130px;
  height: 130px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: conic-gradient(var(--gold) calc(var(--p) * 1%), #f1eee5 0);
  position: relative;
}

.gauge-ring::before {
  content: '';
  position: absolute;
  inset: 14px;
  border-radius: 50%;
  background: #fff;
}

.gauge-ring span {
  position: relative;
  font-family: var(--serif);
  font-size: 26px;
  color: var(--ink);
}

.levels li {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  padding: 7px 0;
}

.levels span {
  width: 40px;
  color: var(--muted);
  flex: none;
}

.levels b {
  width: 22px;
  text-align: right;
}

.lv-track {
  flex: 1;
  height: 8px;
  border-radius: 999px;
  background: #f3f1ea;
  overflow: hidden;
}

.lv-bar {
  height: 100%;
  border-radius: 999px;
  background: linear-gradient(90deg, var(--gold), var(--gold-light));
}

@media (max-width: 1100px) {
  .stat-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
  .chart-grid {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 640px) {
  .stat-grid {
    grid-template-columns: 1fr;
  }
  .bar-chart {
    gap: 6px;
  }
  .bar-value {
    display: none;
  }
}
</style>
