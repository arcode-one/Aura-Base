<script setup lang="ts">
import { onMounted, onUnmounted } from 'vue'
import { RouterView } from 'vue-router'
import { offset } from './domain'
import { useResort } from './stores/resort'
import AppHeader from './components/AppHeader.vue'
import DialogHost from './components/DialogHost.vue'

const store = useResort()

// Казань живёт по московскому времени. Спящую вкладку догоняем при возврате.
let midnight: number
function syncClock() {
  clearTimeout(midnight)
  store.refreshDay()
  const next = Date.parse(offset(store.current, 1) + 'T00:00:00+03:00')
  midnight = window.setTimeout(syncClock, Math.max(100, next - Date.now()))
}
onMounted(() => {
  syncClock()
  document.addEventListener('visibilitychange', syncClock)
  window.addEventListener('pageshow', syncClock)
  window.addEventListener('focus', syncClock)
})
onUnmounted(() => {
  clearTimeout(midnight)
  document.removeEventListener('visibilitychange', syncClock)
  window.removeEventListener('pageshow', syncClock)
  window.removeEventListener('focus', syncClock)
})
</script>
<template>
  <AppHeader />
  <main class="wrap"><RouterView /></main>
  <footer class="wrap">
    <span>Демо Aura Base</span>
    <button data-do="reset" @click="store.dialog = { type: 'reset' }">Сбросить изменения</button>
  </footer>
  <DialogHost />
  <Teleport to="dialog" :disabled="store.dialog?.type !== 'map'">
    <div id="toast" role="status">{{ store.message }}</div>
  </Teleport>
</template>
