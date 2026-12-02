<script setup>
import { ref, computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, logout, currentMember } from '../store'
import { toast } from '../composables/useToast'

const route = useRoute()
const router = useRouter()
const open = ref(false)
const scrolled = ref(false)

const navs = [
  { to: '/', label: '首页' },
  { to: '/rooms', label: '客房预订' },
  { to: '/points', label: '积分商城' },
  { to: '/profile', label: '会员中心' }
]

const member = currentMember

function handleScroll() {
  scrolled.value = window.scrollY > 12
}
if (typeof window !== 'undefined') {
  window.addEventListener('scroll', handleScroll, { passive: true })
}

watch(
  () => route.fullPath,
  () => {
    open.value = false
  }
)

async function doLogout() {
  await logout()
  toast('已退出登录')
  router.push('/')
}
</script>

<template>
  <header class="site-header" :class="{ solid: scrolled }">
    <div class="container header-inner">
      <RouterLink to="/" class="brand">
        <span class="mark">Y</span>
        <span class="brand-text">
          <strong>云顶大酒店</strong>
          <em>YUNDING GRAND HOTEL</em>
        </span>
      </RouterLink>

      <nav class="nav" :class="{ open }">
        <RouterLink v-for="n in navs" :key="n.to" :to="n.to" class="nav-link">{{ n.label }}</RouterLink>
        <RouterLink to="/admin" class="nav-link admin-link">管理后台</RouterLink>
      </nav>

      <div class="header-actions">
        <template v-if="state.user">
          <RouterLink to="/profile" class="user-chip">
            <span class="avatar">{{ (state.user.name || 'U').slice(0, 1) }}</span>
            <span class="user-meta">
              <b>{{ state.user.name }}</b>
              <i v-if="member">{{ member.level }}会员</i>
            </span>
          </RouterLink>
          <button class="btn btn-ghost btn-sm" @click="doLogout">退出</button>
        </template>
        <template v-else>
          <RouterLink to="/login" class="btn btn-dark btn-sm">会员登录</RouterLink>
        </template>
        <button class="burger" @click="open = !open" aria-label="菜单">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>
  </header>
</template>

<style scoped>
.site-header {
  position: sticky;
  top: 0;
  z-index: 60;
  background: rgba(26, 26, 26, 0.92);
  backdrop-filter: blur(14px);
  border-bottom: 1px solid rgba(212, 175, 55, 0.18);
  transition: background 0.2s ease;
}

.site-header.solid {
  background: rgba(20, 20, 21, 0.98);
}

.header-inner {
  height: 72px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #f7f1df;
}

.mark {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--gold), #8a6c1f);
  color: #1a1204;
  font-family: var(--serif);
  font-weight: 700;
  font-size: 20px;
  box-shadow: 0 6px 16px rgba(212, 175, 55, 0.3);
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-text strong {
  font-family: var(--serif);
  font-size: 18px;
  letter-spacing: 0.08em;
  font-weight: 600;
}

.brand-text em {
  font-style: normal;
  font-size: 9px;
  letter-spacing: 0.28em;
  color: rgba(212, 175, 55, 0.85);
}

.nav {
  display: flex;
  align-items: center;
  gap: 6px;
}

.nav-link {
  padding: 8px 16px;
  border-radius: 999px;
  font-size: 14px;
  color: rgba(247, 241, 223, 0.78);
  transition: all 0.16s ease;
  white-space: nowrap;
}

.nav-link:hover {
  color: #fff;
  background: rgba(255, 255, 255, 0.07);
}

.nav-link.router-link-exact-active {
  color: var(--gold);
}

.admin-link {
  border: 1px solid rgba(212, 175, 55, 0.4);
  color: var(--gold-light);
}

.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.user-chip {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 5px 14px 5px 5px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.06);
  border: 1px solid rgba(255, 255, 255, 0.08);
}

.avatar {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--gold), var(--gold-dark));
  color: #1a1204;
  font-weight: 700;
  font-size: 14px;
}

.user-meta {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.user-meta b {
  font-size: 13px;
  color: #f7f1df;
}

.user-meta i {
  font-style: normal;
  font-size: 10px;
  color: var(--gold);
}

.burger {
  display: none;
  flex-direction: column;
  gap: 4px;
  background: transparent;
  border: none;
  padding: 8px;
  cursor: pointer;
}

.burger span {
  width: 20px;
  height: 2px;
  background: #f7f1df;
  border-radius: 2px;
}

@media (max-width: 960px) {
  .nav {
    position: absolute;
    top: 72px;
    left: 0;
    right: 0;
    flex-direction: column;
    align-items: stretch;
    padding: 12px 16px;
    background: #141415;
    border-bottom: 1px solid rgba(212, 175, 55, 0.2);
    display: none;
  }
  .nav.open {
    display: flex;
  }
  .burger {
    display: flex;
  }
}

@media (max-width: 640px) {
  .header-inner {
    height: 64px;
  }
  .nav {
    top: 64px;
  }
  .user-meta {
    display: none;
  }
  .brand-text em {
    display: none;
  }
}
</style>
