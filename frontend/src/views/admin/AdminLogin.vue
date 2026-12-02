<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state, adminLogin } from '../../store'
import { img } from '../../utils/img'
import { toast } from '../../composables/useToast'

const route = useRoute()
const router = useRouter()

const username = ref('admin')
const password = ref('admin123')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    await adminLogin(username.value.trim(), password.value)
    toast('管理员登录成功')
    const redirect = route.query.redirect ? String(route.query.redirect) : '/admin'
    router.replace(redirect)
  } catch (e) {
    error.value = e && e.message ? e.message : '登录失败'
  } finally {
    loading.value = false
  }
}

onMounted(() => {
  if (state.admin) router.replace('/admin')
})
</script>

<template>
  <div class="admin-login">
    <div class="bg" :style="{ backgroundImage: `url(${img('hotel9.jpg')})` }"></div>
    <div class="veil"></div>

    <div class="box">
      <div class="brand">
        <span class="mark">Y</span>
        <div class="brand-text">
          <strong>云顶大酒店</strong>
          <em>ADMIN CONSOLE</em>
        </div>
      </div>

      <h1>管理后台登录</h1>
      <p class="muted small">请输入管理员账号以进入运营管理控制台</p>

      <div v-if="error" class="alert alert-error" style="margin-top: 20px">{{ error }}</div>

      <form @submit.prevent="submit">
        <div class="field">
          <label>管理员账号</label>
          <input v-model="username" class="input" autocomplete="username" />
        </div>
        <div class="field">
          <label>密码</label>
          <input
            v-model="password"
            type="password"
            class="input"
            autocomplete="current-password"
            placeholder="请输入密码"
          />
        </div>
        <button class="btn btn-block" type="submit" :disabled="loading">
          {{ loading ? '登录中...' : '进入控制台' }}
        </button>
      </form>

      <div class="demo">
        <span class="small muted">演示账号</span>
        <code>admin / admin123</code>
      </div>

      <div class="foot">
        <RouterLink to="/" class="small">← 返回前台首页</RouterLink>
        <span class="small muted">后端模式：{{ state.mode === 'server' ? 'SQLite 真实服务' : '本地演示' }}</span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.admin-login {
  position: relative;
  min-height: 100vh;
  display: grid;
  place-items: center;
  padding: 32px 20px;
  overflow: hidden;
}

.bg {
  position: absolute;
  inset: 0;
  background-position: center;
  background-size: cover;
  background-repeat: no-repeat;
  transform: scale(1.05);
}

.veil {
  position: absolute;
  inset: 0;
  background: linear-gradient(140deg, rgba(12, 12, 14, 0.94) 0%, rgba(18, 18, 20, 0.82) 45%, rgba(30, 24, 10, 0.7) 100%);
}

.box {
  position: relative;
  width: 100%;
  max-width: 420px;
  background: rgba(255, 255, 255, 0.97);
  border-radius: 22px;
  padding: 38px 36px;
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.45);
  backdrop-filter: blur(10px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  margin-bottom: 26px;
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
}

.brand-text {
  display: flex;
  flex-direction: column;
  line-height: 1.15;
}

.brand-text strong {
  font-family: var(--serif);
  font-size: 15px;
  letter-spacing: 0.08em;
}

.brand-text em {
  font-style: normal;
  font-size: 9px;
  letter-spacing: 0.26em;
  color: var(--gold-dark);
}

h1 {
  font-family: var(--serif);
  font-size: 25px;
  font-weight: 600;
  margin-bottom: 6px;
}

form {
  margin-top: 24px;
}

.demo {
  margin-top: 20px;
  padding: 12px 16px;
  border-radius: 10px;
  background: #fbf7ea;
  border: 1px dashed #e6d9ae;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
}

.demo code {
  font-family: ui-monospace, Consolas, monospace;
  font-size: 12.5px;
  color: var(--gold-dark);
  font-weight: 600;
}

.foot {
  margin-top: 24px;
  padding-top: 16px;
  border-top: 1px solid var(--line);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.foot a {
  color: var(--blue);
}

.foot a:hover {
  text-decoration: underline;
}
</style>
