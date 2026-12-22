import { createRouter, createWebHistory } from 'vue-router'
import { auth } from './auth'

const buyers = ['client']
const staff = ['admin', 'technicien']
const guestPages = ['/login', '/signup', '/catalogue']

const routes = [
  { path: '/catalogue', component: () => import('./views/ShopView.vue'), meta: { public: true } },
  { path: '/login', component: () => import('./views/LoginView.vue'), meta: { public: true } },
  { path: '/signup', component: () => import('./views/SignupView.vue'), meta: { public: true } },
  { path: '/', component: () => import('./views/HomeView.vue') },
  { path: '/equipments', component: () => import('./views/EquipmentsView.vue'), meta: { roles: staff } },
  { path: '/tickets', component: () => import('./views/TicketsView.vue') },
  { path: '/monitoring', component: () => import('./views/MonitoringView.vue'), meta: { roles: staff } },
  { path: '/shop', component: () => import('./views/ShopView.vue'), meta: { roles: buyers } },
  { path: '/cart', component: () => import('./views/CartView.vue'), meta: { roles: buyers } },
  { path: '/orders', component: () => import('./views/OrdersView.vue'), meta: { roles: ['client', 'admin'] } },
  { path: '/:pathMatch(.*)*', redirect: '/' },
]

const router = createRouter({ history: createWebHistory(), routes })

const home = (role) => (role === 'client' ? '/shop' : '/')

router.beforeEach((to) => {
  if (!to.meta.public && !auth.user) return '/catalogue'
  if (!auth.user) return
  if (guestPages.includes(to.path)) return home(auth.user.role)
  if (to.path === '/' && auth.user.role === 'client') return '/shop'
  if (to.meta.roles && !to.meta.roles.includes(auth.user.role)) return home(auth.user.role)
})

export default router