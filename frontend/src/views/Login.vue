<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login, state, money } from '../store'
import { img } from '../utils/img'
import { toast, toastError } from '../composables/useToast'

const route = useRoute()
const router = useRouter()

const phone = ref('')
const code = ref('')
const sent = ref(false)
const countdown = ref(0)
const error = ref('')
const loading = ref(false)

let timer = null

const fallbackDemos = [
  { id: 'M001', name: '张伟', phone: '13800001111', level: '钻石', points: 12680 },
  { id: 'M002', name: '李娜', phone: '13800002222', level: '金卡', points: 7320 },
  { id: 'M003', name: '王芳', phone: '13800003333', level: '银卡', points: 2860 }
]

const demos = computed(() =>
  state.members && state.members.length >= 3 ? state.members.slice(0, 3) : fallbackDemos
)

function sendCode() {
  if (!/^1\d{10}$/.test(phone.value)) {
    error.value = '请输入正确的 11 位手机号'
    return
  }
  error.value = ''
  sent.value = true
  countdown.value = 60
  toast('验证码已发送（演示环境：任意 4 位数字）')
  clearInterval(timer)
  timer = setInterval(() => {
    countdown.value -= 1
    if (countdown.value <= 0) clearInterval(timer)
  }, 1000)
}

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const m = await login(phone.value, code.value)
    toast('欢迎回来，' + (m && m.name ? m.name : '会员'))
    const redirect = route.query.redirect ? String(route.query.redirect) : '/profile'
    router.replace(redirect)
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}

async function quick(m) {
  phone.value = m.phone
  code.value = '8888'
  await submit()
}

onMounted(() => {
  if (state.user) phone.value = state.user.phone
})
</script>

<template>
  <div class="login-page">
    <div class="login-visual">
      <img :src="img('hotel6.jpg')" alt="酒店大堂" />
      <div class="lv-veil"></div>
      <div class="lv-content">
        <span class="eyebrow light">Membership</span>
        <h2>云顶会员<br />专属礼遇</h2>
        <ul class="lv-list">
          <li><i>◆</i>消费 1 元 = 1 积分，可兑换房费与礼品</li>
          <li><i>◆</i>银卡及以上享延迟退房 / 专属折扣</li>
          <li><i>◆</i>生日月专属礼券与房型升级</li>
        </ul>
      </div>
    </div>

    <div class="login-panel">
      <div class="login-box">
        <div class="brand-line">
          <span class="mark">Y</span>
          <span>云顶大酒店</span>
        </div>
        <h1>会员登录</h1>
        <p class="muted small">未注册的手机号将自动创建会员账号</p>

        <div v-if="error" class="alert alert-error">{{ error }}</div>

        <form @submit.prevent="submit">
          <div class="field">
            <label>手机号</label>
            <input v-model="phone" class="input" maxlength="11" placeholder="请输入 11 位手机号" />
          </div>
          <div class="field">
            <label>验证码</label>
            <div class="code-row">
              <input v-model="code" class="input" maxlength="6" placeholder="4 位验证码" />
              <button type="button" class="btn btn-ghost code-btn" :disabled="countdown > 0" @click="sendCode">
                {{ countdown > 0 ? countdown + 's' : '获取验证码' }}
              </button>
            </div>
          </div>

          <button class="btn btn-block" type="submit" :disabled="loading">
            {{ loading ? '登录中...' : '登录 / 注册' }}
          </button>
          <p class="agree small muted">登录即表示同意《会员服务协议》与《隐私政策》</p>
        </form>

        <div class="demo-block">
          <div class="demo-title"><span>演示账号一键登录</span></div>
          <div class="demo-list">
            <button v-for="m in demos" :key="m.id" class="demo-item" @click="quick(m)">
              <span class="avatar-sm">{{ m.name.slice(0, 1) }}</span>
              <span class="dm">
                <b>{{ m.name }}</b>
                <i>{{ m.level }}会员 · {{ m.points }} 积分</i>
              </span>
              <span class="go">→</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.login-page {
  display: grid;
  grid-template-columns: 1.05fr 1fr;
  min-height: calc(100vh - 72px);
}

.login-visual {
  position: relative;
  overflow: hidden;
  color: #f7f1df;
  display: flex;
  align-items: flex-end;
  padding: 64px;
}

.login-visual img {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.lv-veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(12, 12, 14, 0.35) 0%, rgba(12, 12, 14, 0.9) 100%);
}

.lv-content {
  position: relative;
  max-width: 420px;
}

.eyebrow.light {
  color: var(--gold-light);
}

.lv-content h2 {
  font-family: var(--serif);
  font-size: 38px;
  line-height: 1.35;
  margin: 18px 0 24px;
  font-weight: 600;
}

.lv-list li {
  display: flex;
  gap: 10px;
  font-size: 13.5px;
  color: rgba(247, 241, 223, 0.75);
  padding: 7px 0;
  line-height: 1.7;
}

.lv-list i {
  font-style: normal;
  color: var(--gold);
  font-size: 9px;
  margin-top: 7px;
}

.login-panel {
  display: grid;
  place-items: center;
  padding: 48px 24px;
  background: var(--bg);
}

.login-box {
  width: 100%;
  max-width: 400px;
}

.brand-line {
  display: flex;
  align-items: center;
  gap: 10px;
  font-family: var(--serif);
  font-size: 16px;
  letter-spacing: 0.08em;
  margin-bottom: 28px;
  color: var(--ink);
}

.mark {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: linear-gradient(135deg, var(--gold), #8a6c1f);
  color: #1a1204;
  font-weight: 700;
}

.login-box h1 {
  font-family: var(--serif);
  font-size: 28px;
  margin-bottom: 6px;
  font-weight: 600;
}

.login-box form {
  margin-top: 26px;
}

.code-row {
  display: flex;
  gap: 10px;
}

.code-btn {
  flex: none;
  min-width: 120px;
  border-radius: 10px;
}

.agree {
  text-align: center;
  margin-top: 14px;
}

.demo-block {
  margin-top: 32px;
}

.demo-title {
  display: flex;
  align-items: center;
  gap: 12px;
  font-size: 12px;
  color: var(--muted);
  margin-bottom: 14px;
}

.demo-title::before,
.demo-title::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--line);
}

.demo-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.demo-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px;
  border-radius: 11px;
  border: 1px solid var(--line);
  background: #fff;
  cursor: pointer;
  text-align: left;
  transition: all 0.16s ease;
}

.demo-item:hover {
  border-color: var(--gold);
  box-shadow: var(--shadow-sm);
  transform: translateX(2px);
}

.avatar-sm {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--ink);
  color: var(--gold-light);
  font-weight: 700;
  flex: none;
}

.dm {
  flex: 1;
  display: flex;
  flex-direction: column;
  line-height: 1.3;
}

.dm b {
  font-size: 13.5px;
}

.dm i {
  font-style: normal;
  font-size: 11px;
  color: var(--muted);
}

.go {
  color: var(--gold-dark);
}

@media (max-width: 960px) {
  .login-page {
    grid-template-columns: 1fr;
  }
  .login-visual {
    display: none;
  }
}
</style>
