<script setup lang="ts">
import { computed, onMounted, onBeforeUnmount, ref, watch } from 'vue'
import { useResort } from '../stores/resort'
import { statusNames } from '../domain'
import Icon from './Icon.vue'
import type { createScene } from '../map3d/scene'
import type { Surfaces } from '../map3d/surfaces'

const props = defineProps<{ large?: boolean }>()
const highlight = defineModel<number | null>({ default: null })
const store = useResort()
const layer = ref<HTMLDivElement>()
const canvas = ref<HTMLCanvasElement>()
const ready = ref(false)
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = ref(reduceMotion.matches)
const active = computed(() => !reduced.value && (!store.dialog || props.large === true))
function preferencesChanged() {
  reduced.value = reduceMotion.matches
}
let scene: ReturnType<typeof createScene> | undefined
let origin: { x: number; y: number; room: number | null } | null = null
let disposed = false

function start(e: PointerEvent) {
  origin = null
  if (!e.isPrimary || e.button !== 0) return
  const marker = (e.target as Element).closest<HTMLElement>('[data-room]')
  origin = { x: e.clientX, y: e.clientY, room: marker ? Number(marker.dataset.room) : null }
  canvas.value?.focus({ preventScroll: true })
}
function move(e: PointerEvent) {
  if (origin) {
    if (Math.hypot(e.clientX - origin.x, e.clientY - origin.y) <= 5) {
      e.stopPropagation()
      return
    }
    origin = null
  }
  if (e.buttons) {
    highlight.value = null
  } else if (e.pointerType === 'mouse' && e.target === canvas.value && scene) {
    const i = scene.pick(e)
    canvas.value!.style.cursor = i === null ? 'grab' : 'pointer'
    highlight.value = i
  }
}
function select(e: PointerEvent) {
  const press = origin
  origin = null
  if (!press || !scene || Math.hypot(e.clientX - press.x, e.clientY - press.y) > 5) return
  const room = press.room ?? scene.pick(e)
  if (room !== null) store.openRoom(room)
}
function wheel(e: WheelEvent) {
  if (!props.large && !e.ctrlKey && !e.metaKey && !layer.value?.closest('.map:focus-within')) {
    e.stopImmediatePropagation()
  }
}
function fallback(message: string) {
  if (disposed) return
  store.mapFallback = true
  store.notify(message, 7000)
}
onMounted(async () => {
  reduceMotion.addEventListener('change', preferencesChanged)
  let materials: Surfaces | undefined
  try {
    const context = canvas.value!.getContext('webgl2', { alpha: false, antialias: false })
    if (!context) {
      fallback('Для 3D нужен WebGL 2. Проверь аппаратное ускорение в браузере.')
      return
    }
    const { createScene, surfaces } = await import('../map3d/scene')
    if (disposed) return
    materials = await surfaces()
    if (disposed) {
      materials.dispose()
      return
    }
    const labels = Array.from(layer.value!.querySelectorAll<HTMLElement>('.tag'))
    scene = createScene(
      context,
      labels,
      store.mapPose,
      (pose) => (store.mapPose = pose),
      materials,
      store.mapElapsed,
      layer.value,
    )
    scene.animate(active.value)
    scene.highlight(highlight.value)
    ready.value = true
  } catch {
    if (!scene) materials?.dispose()
    fallback('Не удалось загрузить 3D-карту. Обнови страницу и попробуй ещё раз.')
  }
})
watch(highlight, (i) => scene?.highlight(i))
watch(active, (enabled) => scene?.animate(enabled))
onBeforeUnmount(() => {
  disposed = true
  reduceMotion.removeEventListener('change', preferencesChanged)
  if (scene) {
    store.mapElapsed = scene.elapsed
    scene.dispose()
  }
})
</script>
<template>
  <div
    ref="layer"
    class="sceneLayer"
    :aria-busy="!ready"
    @wheel.capture="wheel"
    @pointerdown="start"
    @pointermove="move"
    @pointerup="select"
    @pointerleave="highlight = null"
    @pointercancel="origin = null"
  >
    <canvas
      ref="canvas"
      tabindex="0"
      aria-label="Карта 3D. Вращение стрелками, масштаб плюс и минус, исходный вид Home."
      title="Перетаскивай карту левой кнопкой мыши, вращай правой. Колёсико меняет масштаб под курсором."
      @keydown="scene?.key($event)"
      @webglcontextlost="fallback('Браузер прервал работу 3D. Для повторной загрузки обнови страницу.')"
    />
    <span v-if="!ready" class="sceneLoading" role="status">Загружаем 3D…</span>
    <button
      v-for="{ cabin, i, status } in store.rooms"
      :key="cabin.id"
      class="tag"
      :data-room="i"
      :aria-label="cabin.id + ', ' + statusNames[status]"
      :class="[
        status,
        { highlight: highlight === i, dim: store.filter !== 'all' && store.filter !== status },
      ]"
      @mouseenter="highlight = i"
      @mouseleave="highlight = null"
      @focus="highlight = i"
      @blur="highlight = null"
      @click="!$event.detail && store.openRoom(i)"
    >
      <i class="dot"></i>
      {{ cabin.id }}
    </button>
  </div>
  <div v-if="ready" class="zoom">
    <button
      class="circle"
      aria-label="Вернуть исходный вид"
      title="Вернуть исходный вид"
      @click="scene?.reset()"
    >
      <Icon name="RotateCcw" />
    </button>
    <button
      class="circle"
      aria-label="Приблизить"
      :disabled="(store.mapPose?.zoom ?? 1) >= 2.5"
      @click="scene?.zoom(0.5)"
    >
      <Icon name="Plus" />
    </button>
    <button
      class="circle"
      aria-label="Отдалить"
      :disabled="(store.mapPose?.zoom ?? 1) <= 1"
      @click="scene?.zoom(-0.5)"
    >
      <Icon name="Minus" />
    </button>
  </div>
</template>
