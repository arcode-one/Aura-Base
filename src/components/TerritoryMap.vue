<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { gsap } from 'gsap'
import { statusNames } from '../domain'
import { image } from '../images'
import { useResort } from '../stores/resort'
import Icon from './Icon.vue'
import SceneMap from './SceneMap.vue'

const props = defineProps<{ large?: boolean }>()
const highlight = defineModel<number | null>({ default: null })
const store = useResort()
const map = ref<HTMLDivElement>(),
  terrain = ref<HTMLDivElement>()
const zoom = ref(1)
const view = { scale: 1, x: 0, y: 0 }
let drag: { x: number; y: number } | null = null
let moved = false
function position() {
  const outer = map.value,
    inner = terrain.value
  if (!outer || !inner) return
  const dx = Math.max(0, (view.scale * inner.offsetWidth - outer.clientWidth) / 2)
  const dy = ((view.scale - 1) * outer.clientHeight) / 2
  view.x = Math.min(dx, Math.max(-dx, view.x))
  view.y = Math.min(dy, Math.max(-dy, view.y))
  inner.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.scale})`
  inner.style.setProperty('--pin-scale', String(1 / view.scale))
}
function changeZoom(step: number) {
  zoom.value = Math.max(1, Math.min(2.5, zoom.value + step))
  gsap.to(view, {
    scale: zoom.value,
    duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.25,
    ease: 'power2.out',
    overwrite: true,
    onUpdate: position,
  })
}
function start(event: PointerEvent) {
  if (!event.isPrimary) return
  moved = false
  if (zoom.value > 1 || props.large) drag = { x: event.clientX - view.x, y: event.clientY - view.y }
}
function move(event: PointerEvent) {
  if (!drag || !event.isPrimary) return
  const x = event.clientX - drag.x,
    y = event.clientY - drag.y
  if (!moved && Math.hypot(x - view.x, y - view.y) < 4) return
  terrain.value!.setPointerCapture(event.pointerId)
  moved = true
  view.x = x
  view.y = y
  position()
}
function choose(event: MouseEvent, i: number) {
  if (!moved || !event.detail) store.openRoom(i)
}
function releaseFocus(event: KeyboardEvent) {
  if (!props.large && event.target instanceof HTMLElement) event.target.blur()
}
let observer: ResizeObserver | undefined
watch(
  terrain,
  (element) => {
    if (!element || !map.value) return
    highlight.value = null
    observer = new ResizeObserver(position)
    observer.observe(map.value)
    position()
  },
  { flush: 'post' },
)
onBeforeUnmount(() => {
  observer?.disconnect()
  gsap.killTweensOf(view)
})
</script>
<template>
  <div
    ref="map"
    class="map"
    :class="{ large, draggable: zoom > 1 || large }"
    @keydown.esc="releaseFocus"
  >
    <div
      v-if="store.mapFallback"
      ref="terrain"
      class="terrain"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="drag = null"
      @pointercancel="drag = null"
    >
      <img
        class="forest"
        :src="image('forest')"
        draggable="false"
        alt="Лесные дорожки и костровая площадка"
      />
      <button
        v-for="{ cabin, i, status } in store.rooms"
        :key="cabin.id"
        class="pin"
        :data-do="'room:' + i"
        :data-room="i"
        :aria-label="cabin.id + ', ' + statusNames[status]"
        :class="[
          status,
          { dim: store.filter !== 'all' && store.filter !== status, highlight: highlight === i },
        ]"
        :style="{ left: cabin.map.x + '%', top: cabin.map.y + '%', width: cabin.map.width + '%' }"
        @mouseenter="highlight = i"
        @mouseleave="highlight = null"
        @focus="highlight = i"
        @blur="highlight = null"
        @click="choose($event, i)"
      >
        <img class="lodge" :src="image('map-' + cabin.id)" draggable="false" alt="" />
        <span class="tag" :style="{ left: cabin.map.roofX + '%', top: cabin.map.roofY + '%' }">
          <i class="dot"></i>
          {{ cabin.id }}
        </span>
      </button>
    </div>
    <SceneMap v-else-if="large || store.dialog?.type !== 'map'" v-model="highlight" :large="large" />
    <div v-if="store.mapFallback" class="zoom">
      <button
        class="circle"
        aria-label="Приблизить"
        data-do="zoom:1"
        :disabled="zoom === 2.5"
        @click="changeZoom(0.5)"
      >
        <Icon name="Plus" />
      </button>
      <button
        class="circle"
        aria-label="Отдалить"
        data-do="zoom:-1"
        :disabled="zoom === 1"
        @click="changeZoom(-0.5)"
      >
        <Icon name="Minus" />
      </button>
    </div>
    <button
      v-if="large"
      class="circle expand"
      data-do="close"
      aria-label="Свернуть карту"
      @click="store.close"
    >
      <Icon name="Minimize" />
    </button>
    <button
      v-else
      class="circle expand"
      data-do="expand"
      aria-label="Развернуть карту"
      @click="store.dialog = { type: 'map' }"
    >
      <Icon name="Maximize" />
    </button>
  </div>
</template>
