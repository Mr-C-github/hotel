import { createRouter, createWebHashHistory } from 'vue-router'
import { bootstrap, state } from '../store'

const routes = [
  { path: '/', name: 'home', component: () => import('../views/Home.vue'), meta: { title: '首页' } },
  { path: '/rooms', name: 'rooms', component: () => import('../views/RoomList.vue'), meta: { title: '客房预订' } },
  { path: '/rooms/:id', name: 'room-detail', component: () => import('../views/RoomDetail.vue'), meta: { title: '房型详情' } },
  { path: '/booking/:id', name: 'booking', component: () => import('../views/Booking.vue'), meta: { title: '填写订单' } },
  { path: '/points', name: 'points', component: () => import('../views/PointsShop.vue'), meta: { title: '积分商城' } },
  { path: '/login', name: 'login', component: () => import('../views/Login.vue'), meta: { title: '会员登录' } },
  { path: '/profile', name: 'profile', component: () => import('../views/Profile.vue'), meta: { title: '会员中心', auth: true } },
  {
    path: '/admin/login',
    name: 'admin-login',
    component: () => import('../views/admin/AdminLogin.vue'),
    meta: { title: '管理员登录', adminGuest: true }
  },
  {
    path: '/admin',
    component: () => import('../views/admin/AdminLayout.vue'),
    meta: { admin: true },
    children: [
      { path: '', name: 'admin-dashboard', component: () => import('../views/admin/Dashboard.vue'), meta: { title: '数据看板' } },
      { path: 'rooms', name: 'admin-rooms', component: () => import('../views/admin/AdminData.vue'), meta: { title: '房间管理', resource: 'rooms' } },
      { path: 'orders', name: 'admin-orders', component: () => import('../views/admin/AdminData.vue'), meta: { title: '订单管理', resource: 'orders' } },
      { path: 'members', name: 'admin-members', component: () => import('../views/admin/AdminData.vue'), meta: { title: '会员管理', resource: 'members' } },
      { path: 'coupons', name: 'admin-coupons', component: () => import('../views/admin/AdminData.vue'), meta: { title: '优惠券管理', resource: 'coupons' } },
      { path: 'products', name: 'admin-products', component: () => import('../views/admin/AdminData.vue'), meta: { title: '积分商品', resource: 'products' } }
    ]
  },
  { path: '/:pathMatch(.*)*', redirect: '/' }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})

router.beforeEach(async (to) => {
  await bootstrap()

  // 服务端模式下后台需要管理员登录；本地演示模式保持可直接访问
  if (to.path.startsWith('/admin/login')) return true
  if (to.path.startsWith('/admin') && state.mode === 'server' && !state.admin) {
    return { path: '/admin/login', query: { redirect: to.fullPath } }
  }
  if (to.meta && to.meta.auth && state.mode === 'server' && !state.user) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
  return true
})

router.afterEach((to) => {
  const t = to.meta && to.meta.title
  document.title = t ? `${t} · 云顶大酒店` : '云顶大酒店 · 预订管理系统'
})

export default router
