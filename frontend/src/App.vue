<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import SiteHeader from './components/SiteHeader.vue'
import { state, retryServer } from './store'
import { toasts } from './composables/useToast'

const route = useRoute()
const isAdmin = computed(() => route.path.startsWith('/admin'))
</script>

<template>
  <template v-if="isAdmin">
    <RouterView />
  </template>
  <template v-else>
    <SiteHeader />
    <main class="site-main">
      <RouterView />
    </main>

    <footer class="site-footer">
      <div class="container footer-grid">
        <div>
          <div class="brand footer-brand">
            <span class="mark">Y</span>
            <span class="brand-text">
              <strong>云顶大酒店</strong>
              <em>YUNDING GRAND HOTEL</em>
            </span>
          </div>
          <p class="footer-desc">
            以东方待客之道，呈现一处可以安心停靠的城市栖居。<br />
            在线预订 · 会员积分 · 专属礼遇，一站式服务。
          </p>
        </div>
        <div>
          <h4>快速入口</h4>
          <ul class="footer-links">
            <li><RouterLink to="/rooms">客房预订</RouterLink></li>
            <li><RouterLink to="/points">积分商城</RouterLink></li>
            <li><RouterLink to="/profile">会员中心</RouterLink></li>
            <li><RouterLink to="/admin">管理后台</RouterLink></li>
          </ul>
        </div>
        <div>
          <h4>联系我们</h4>
          <ul class="footer-links">
            <li>预订热线：400-888-6688</li>
            <li>邮箱：hello@yunding-hotel.com</li>
            <li>地址：杭州市西湖区云顶路 88 号</li>
            <li>微信：xmdoor</li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <div class="container between">
          <span>© 2026 云顶大酒店 · 酒店预订管理系统</span>
          <span class="footer-note">
            <span class="dot-status" :class="state.mode === 'server' ? 'on' : 'off'"></span>
            {{ state.mode === 'server' ? '已连接 SQLite 后端（真实接口）' : '本地演示模式（后端未连接）' }}
          </span>
          <span v-if="state.mode !== 'server'" class="footer-retry">
            <button class="link-btn" :disabled="state.connecting" @click="retryServer">
              {{ state.connecting ? '正在连接后端…' : '重试连接后端' }}
            </button>
            <span v-if="state.bootError" class="footer-err">{{ state.bootError }}</span>
          </span>        </div>
      </div>
    </footer>
  </template>

  <div class="toast-layer">
    <TransitionGroup name="toast">
      <div v-for="t in toasts" :key="t.id" class="toast" :class="'toast-' + t.type">
        {{ t.message }}
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.site-main {
  flex: 1;
}

.site-footer {
  background: #141415;
  color: rgba(247, 241, 223, 0.72);
  margin-top: 60px;
}

.footer-grid {
  display: grid;
  grid-template-columns: 1.6fr 1fr 1.2fr;
  gap: 40px;
  padding-top: 54px;
  padding-bottom: 42px;
}

.brand {
  display: flex;
  align-items: center;
  gap: 12px;
  color: #f7f1df;
}

.footer-brand {
  margin-bottom: 16px;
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

.footer-desc {
  font-size: 13px;
  line-height: 1.9;
  color: rgba(247, 241, 223, 0.55);
}

.site-footer h4 {
  color: #f7f1df;
  font-size: 14px;
  margin-bottom: 16px;
  letter-spacing: 0.08em;
}

.footer-links li {
  font-size: 13px;
  padding: 6px 0;
  color: rgba(247, 241, 223, 0.6);
}

.footer-links a:hover {
  color: var(--gold);
}

.footer-bottom {
  border-top: 1px solid rgba(255, 255, 255, 0.07);
  padding: 18px 0;
  font-size: 12px;
  color: rgba(247, 241, 223, 0.4);
}

.footer-note {
  color: rgba(212, 175, 55, 0.6);
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.dot-status {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  display: inline-block;
}

.dot-status.on {
  background: #35c07f;
  box-shadow: 0 0 0 3px rgba(53, 192, 127, 0.18);
}

.dot-status.off {
  background: #c8871f;
  box-shadow: 0 0 0 3px rgba(200, 135, 31, 0.18);
}

.footer-retry {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.footer-err {
  font-size: 11px;
  color: rgba(255, 255, 255, 0.32);
  max-width: 340px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.toast-layer {
  position: fixed;
  left: 50%;
  bottom: 36px;
  transform: translateX(-50%);
  z-index: 200;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;
}

.toast {
  padding: 12px 22px;
  border-radius: 999px;
  background: rgba(26, 26, 26, 0.94);
  color: #f7f1df;
  font-size: 14px;
  box-shadow: var(--shadow);
  border: 1px solid rgba(212, 175, 55, 0.3);
}

.toast-error {
  background: rgba(139, 38, 28, 0.96);
  border-color: rgba(255, 255, 255, 0.16);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

@media (max-width: 960px) {
  .footer-grid {
    grid-template-columns: 1fr;
    gap: 28px;
  }
}

@media (max-width: 640px) {
  .footer-bottom .between {
    flex-direction: column;
    gap: 6px;
    text-align: center;
  }
}
</style>
