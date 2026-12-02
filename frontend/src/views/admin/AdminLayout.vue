<script setup>
import { ref, computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { stats, resetDemo, state, adminLogout, isServerMode } from '../../store'
import { toast } from '../../composables/useToast'

const route = useRoute()
const router = useRouter()
const collapsed = ref(false)

const menus = [
  { to: '/admin', label: '数据看板', icon: '📊', exact: true },
  { to: '/admin/rooms', label: '房间管理', icon: '🛏' },
  { to: '/admin/orders', label: '订单管理', icon: '📋' },
  { to: '/admin/members', label: '会员管理', icon: '👥' },
  { to: '/admin/coupons', label: '优惠券管理', icon: '🎫' },
  { to: '/admin/products', label: '积分商品', icon: '🎁' }
]

const title = computed(() => route.meta.title || '管理后台')

const todayStr = new Date().toLocaleDateString('zh-CN', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
  weekday: 'long'
})

async function doReset() {
  if (!confirm('确定要重置所有演示数据吗？本地修改将丢失。')) return
  try {
    await resetDemo()
    toast('演示数据已重置')
    router.push('/admin')
  } catch (e) {
    toast(e && e.message ? e.message : '重置失败', 'error')
  }
}

async function doLogout() {
  await adminLogout()
  toast('已退出管理后台')
  router.push('/admin/login')
}
</script>

<template>
  <div class="admin">
    <aside class="sidebar" :class="{ collapsed }">
      <div class="sb-brand">
        <span class="mark">Y</span>
        <div v-if="!collapsed" class="sb-brand-text">
          <strong>云顶大酒店</strong>
          <em>管理后台</em>
        </div>
      </div>

      <nav class="sb-nav">
        <RouterLink
          v-for="m in menus"
          :key="m.to"
          :to="m.to"
          class="sb-link"
          :class="{ active: m.exact ? route.path === m.to : route.path === m.to }"
        >
          <span class="sb-icon">{{ m.icon }}</span>
          <span v-if="!collapsed" class="sb-label">{{ m.label }}</span>
        </RouterLink>
      </nav>

      <div class="sb-foot">
        <RouterLink to="/" class="sb-link">
          <span class="sb-icon">↩</span>
          <span v-if="!collapsed" class="sb-label">返回前台</span>
        </RouterLink>
        <button class="sb-link as-btn" @click="doReset">
          <span class="sb-icon">↻</span>
          <span v-if="!collapsed" class="sb-label">重置演示数据</span>
        </button>
      </div>
    </aside>

    <div class="main">
      <header class="topbar">
        <div class="row">
          <button class="collapse-btn" @click="collapsed = !collapsed">☰</button>
          <div>
            <h1>{{ title }}</h1>
            <p class="small muted">{{ todayStr }}</p>
          </div>
        </div>
        <div class="row">
          <span class="badge" :class="isServerMode ? 'badge-green' : 'badge-orange'">
            {{ isServerMode ? 'SQLite 后端' : '本地演示' }}
          </span>
          <span class="badge badge-gold">待入住 {{ stats.pending }}</span>
          <span class="badge badge-blue">入住中 {{ stats.occupancy }}%</span>
          <RouterLink to="/" class="btn btn-ghost btn-sm">前台预览</RouterLink>
          <template v-if="state.admin">
            <span class="admin-name">{{ state.admin.username }}</span>
            <button class="btn btn-ghost btn-sm" @click="doLogout">退出</button>
          </template>
        </div>
      </header>

      <div class="content">
        <RouterView />
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin {
  display: flex;
  min-height: 100vh;
  background: #f4f3ef;
}

.sidebar {
  width: 232px;
  flex: none;
  background: #16161a;
  color: rgba(247, 241, 223, 0.72);
  display: flex;
  flex-direction: column;
  padding: 22px 14px;
  transition: width 0.2s ease;
  position: sticky;
  top: 0;
  height: 100vh;
}

.sidebar.collapsed {
  width: 76px;
}

.sb-brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 8px 22px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.07);
  margin-bottom: 18px;
  overflow: hidden;
}

.mark {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--gold), #8a6c1f);
  color: #1a1204;
  font-family: var(--serif);
  font-weight: 700;
  font-size: 18px;
  flex: none;
}

.sb-brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.2;
  white-space: nowrap;
}

.sb-brand-text strong {
  font-family: var(--serif);
  font-size: 15px;
  color: #f7f1df;
  letter-spacing: 0.06em;
}

.sb-brand-text em {
  font-style: normal;
  font-size: 10px;
  color: var(--gold);
  letter-spacing: 0.2em;
}

.sb-nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
  flex: 1;
}

.sb-link {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 10px;
  font-size: 14px;
  color: rgba(247, 241, 223, 0.66);
  transition: all 0.16s ease;
  white-space: nowrap;
  background: transparent;
  border: none;
  cursor: pointer;
  text-align: left;
  width: 100%;
  font-family: inherit;
}

.sb-link:hover {
  background: rgba(255, 255, 255, 0.06);
  color: #fff;
}

.sb-link.active {
  background: rgba(212, 175, 55, 0.16);
  color: var(--gold-light);
  font-weight: 600;
}

.sb-icon {
  width: 20px;
  text-align: center;
  flex: none;
  font-size: 15px;
}

.sb-foot {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  padding-top: 12px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.topbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  padding: 18px 28px;
  background: #fff;
  border-bottom: 1px solid var(--line);
  position: sticky;
  top: 0;
  z-index: 20;
  flex-wrap: wrap;
}

.topbar h1 {
  font-family: var(--serif);
  font-size: 21px;
  font-weight: 600;
}

.collapse-btn {
  width: 36px;
  height: 36px;
  border-radius: 9px;
  border: 1px solid var(--line);
  background: #fff;
  cursor: pointer;
  font-size: 15px;
}

.admin-name {
  font-size: 13px;
  color: var(--muted);
  font-weight: 600;
}

.content {
  padding: 24px 28px 40px;
}

@media (max-width: 960px) {
  .sidebar {
    width: 76px;
  }
  .sb-brand-text,
  .sb-label {
    display: none;
  }
  .content {
    padding: 16px;
  }
  .topbar {
    padding: 14px 16px;
  }
}
</style>
