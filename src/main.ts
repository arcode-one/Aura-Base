import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { createRouter, createWebHashHistory } from 'vue-router'
import App from './App.vue'
import Overview from './views/Overview.vue'
import Calendar from './views/Calendar.vue'
import Guests from './views/Guests.vue'
import './styles/main.scss'

const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', component: Overview },
    { path: '/bookings', component: Calendar },
    { path: '/guests', component: Guests },
    { path: '/analytics', component: () => import('./views/Analytics.vue') },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: (to, from) => (to.path === from.path ? false : { top: 0 }),
})
createApp(App).use(createPinia()).use(router).mount('#app')
