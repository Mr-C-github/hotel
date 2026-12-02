import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { bootstrap } from './store'
import './styles/main.css'

const app = createApp(App)
app.use(router)

bootstrap()
  .catch(() => {})
  .finally(() => {
    app.mount('#app')
  })
