<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useResort } from '../stores/resort'
import Icon from './Icon.vue'
import logo from '../../assets/logo-aura.svg'

const store = useResort()
const router = useRouter()
const route = useRoute()
const tabs = [
  ['/', 'Обзор'],
  ['/bookings', 'Бронирования'],
  ['/guests', 'Гости'],
  ['/analytics', 'Аналитика'],
]
const expanded = ref(false)
const toggle = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const compact = window.matchMedia('(max-width: 1200px)')

function closeMenu() {
  expanded.value = false
}
function escapeMenu() {
  if (!expanded.value) return
  closeMenu()
  toggle.value?.focus({ preventScroll: true })
}
async function toggleMenu() {
  expanded.value = !expanded.value
  if (expanded.value) {
    await nextTick()
    menu.value?.querySelector<HTMLButtonElement>('[aria-current]')?.focus({ preventScroll: true })
  }
}
function outside(event: Event) {
  const target = event.target as Node
  if (expanded.value && !menu.value?.contains(target) && !toggle.value?.contains(target)) closeMenu()
}
function navigate(path: string) {
  closeMenu()
  store.filter = 'all'
  router.push(path)
}
function newBooking() {
  closeMenu()
  store.openBooking()
}
watch(
  () => route.path,
  (path) => {
    closeMenu()
    store.close()
    store.filter = 'all'
    document.title = 'Aura Base | ' + (tabs.find(([p]) => p === path)?.[1] ?? 'Обзор')
  },
  { immediate: true },
)
onMounted(() => {
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('focusin', outside)
  compact.addEventListener('change', closeMenu)
})
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('focusin', outside)
  compact.removeEventListener('change', closeMenu)
})
</script>
<template>
  <header class="appHeader" :class="{ expanded }" @keydown.esc="escapeMenu">
    <button class="brand" data-do="tab:0" aria-label="Aura Base, обзор" @click="navigate('/')">
      <span class="brandMark"><img :src="logo" alt="" /></span>
      <span class="brandName">Aura Base</span>
    </button>
    <nav class="headerNav" id="sections" ref="menu" aria-label="Разделы">
      <button
        v-for="([path, title], i) in tabs"
        :key="path"
        :data-do="'tab:' + i"
        :aria-current="route.path === path ? 'page' : undefined"
        @click="navigate(path)"
      >
        {{ title }}
      </button>
    </nav>
    <button class="add" data-do="new" aria-label="Новая бронь" @click="newBooking">
      <Icon name="Plus" :size="17" />
      <span>Новая бронь</span>
    </button>
    <button
      ref="toggle"
      class="menuToggle"
      :aria-expanded="expanded"
      aria-controls="sections"
      :aria-label="expanded ? 'Закрыть меню' : 'Открыть меню'"
      @click="toggleMenu"
    >
      <svg
        width="18"
        height="18"
        viewBox="0 0 18 18"
        data-icon="Меню"
        aria-hidden="true"
        stroke="currentColor"
        stroke-width="1.5"
        stroke-linecap="round"
      >
        <path d="M1 3h16" />
        <path d="M1 9h16" />
        <path d="M1 15h16" />
      </svg>
    </button>
  </header>
</template>
