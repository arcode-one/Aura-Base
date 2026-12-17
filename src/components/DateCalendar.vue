<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { changeMonth, gridDays } from '../calendar'
import { minDay, maxDay, offset, pretty } from '../domain'
import { useResort } from '../stores/resort'
import Icon from './Icon.vue'

const props = withDefaults(
  defineProps<{
    value: string
    min?: string
    max?: string
    busy?: (day: string) => boolean
    start?: string
    end?: string
  }>(),
  { min: minDay, max: maxDay },
)
const emit = defineEmits<{ pick: [date: string] }>()
const grid = ref<HTMLElement>()
const weekdays = ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб', 'Вс']
const store = useResort()
function limitDate(date: string) {
  if (date < props.min) return props.min
  if (date > props.max) return props.max
  return date
}
const cursor = ref(limitDate(props.value))
const month = computed(() => cursor.value.slice(0, 7))
const title = computed(() => pretty(month.value + '-01', { month: 'long', year: 'numeric' }))
const days = computed(() =>
  gridDays(month.value).map((date) => {
    const busy = props.busy?.(date) ?? false
    const disabled = busy || date < props.min || date > props.max
    const selected = (date === props.value && !disabled) || date === props.start || date === props.end
    return {
      date,
      busy,
      disabled,
      selected: selected && !busy,
      label: pretty(date, { day: 'numeric', month: 'long', year: 'numeric' }),
    }
  }),
)
const canGoBack = computed(() => month.value > props.min.slice(0, 7))
const canGoForward = computed(() => month.value < props.max.slice(0, 7))
const tabDay = computed(
  () =>
    days.value.find((d) => d.date === cursor.value && !d.disabled)?.date ??
    days.value.find((d) => d.date.startsWith(month.value) && !d.disabled)?.date,
)

watch(
  () => props.value,
  (date) => (cursor.value = limitDate(date)),
)
function choose(date: string) {
  cursor.value = date
  emit('pick', date)
}
function shift(step: number, event?: MouseEvent) {
  if ((step < 0 && !canGoBack.value) || (step > 0 && !canGoForward.value)) return
  // В WebKit клик по стрелке может оставить фокус за пределами календаря.
  if (event?.currentTarget instanceof HTMLButtonElement)
    event.currentTarget.focus({ preventScroll: true })
  const target = changeMonth(month.value, step)
  cursor.value = props.value.startsWith(target) ? props.value : target + '-01'
}
function focusDay() {
  grid.value?.querySelector<HTMLButtonElement>('[tabindex="0"]')?.focus({ preventScroll: true })
}
defineExpose({ focusDay })
function onKey(event: KeyboardEvent) {
  const delta: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }
  const date = (event.target as HTMLElement).dataset.date
  if (!date) return
  if (event.key === 'PageUp' || event.key === 'PageDown') {
    shift(event.key === 'PageUp' ? -1 : 1)
  } else if (delta[event.key]) {
    const step = delta[event.key]
    let next = offset(date, step)
    while (next >= props.min && next <= props.max && props.busy?.(next))
      next = offset(next, Math.sign(step))
    if (next >= props.min && next <= props.max) cursor.value = next
  } else return
  event.preventDefault()
  nextTick(focusDay)
}
</script>
<template>
  <div class="dateCalendar">
    <div class="monthHead">
      <strong aria-live="polite">{{ title }}</strong>
      <div class="monthNav">
        <button
          type="button"
          aria-label="Предыдущий месяц"
          :disabled="!canGoBack"
          @click="shift(-1, $event)"
        >
          <Icon name="ChevronLeft" :size="16" />
        </button>
        <button
          type="button"
          aria-label="Следующий месяц"
          :disabled="!canGoForward"
          @click="shift(1, $event)"
        >
          <Icon name="ChevronRight" :size="16" />
        </button>
      </div>
    </div>
    <div class="monthWeek" aria-hidden="true">
      <span v-for="name in weekdays" :key="name">{{ name }}</span>
    </div>
    <div ref="grid" class="monthDays" role="group" :aria-label="title" @keydown="onKey">
      <button
        v-for="d in days"
        :key="d.date"
        type="button"
        :data-date="d.date"
        :aria-label="d.label + (d.busy ? ', занято' : '')"
        :aria-pressed="d.selected"
        :aria-current="d.date === store.current ? 'date' : undefined"
        :tabindex="d.date === tabDay ? 0 : -1"
        :disabled="d.disabled"
        :class="{
          outside: !d.date.startsWith(month),
          busy: d.busy,
          selected: d.selected,
          range: start && end && d.date > start && d.date < end && !d.disabled,
        }"
        @click="choose(d.date)"
      >
        {{ Number(d.date.slice(-2)) }}
      </button>
    </div>
  </div>
</template>
