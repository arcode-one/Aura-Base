<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useFieldDismiss } from '../useFieldDismiss'
import { maxDay, minDay, offset } from '../domain'
import { occupiedNights } from '../calendar'
import { useResort } from '../stores/resort'
import DateCalendar from './DateCalendar.vue'
import Icon from './Icon.vue'

const props = defineProps<{ room: number; editId?: number }>()
const start = defineModel<string>('start', { required: true })
const end = defineModel<string>('end', { required: true })
const store = useResort()
const active = ref<'start' | 'end' | null>(null)
const root = ref<HTMLElement>()
const calendar = ref<InstanceType<typeof DateCalendar>>()
const popup = ref<HTMLElement>()
const nights = computed(() => occupiedNights(store.stays, props.room, props.editId))
const unavailable = computed(() => nights.value.busy(start.value))
function checkoutLimit(date: string) {
  return nights.value.lastCheckout(date, offset(maxDay, 1))
}
const fields = computed(
  () =>
    [
      { name: 'start', label: 'Заезд', date: start.value },
      { name: 'end', label: 'Выезд', date: end.value },
    ] as const,
)
function close() {
  if (!active.value) return
  const field = root.value?.querySelector<HTMLButtonElement>('[name="' + active.value + '"]')
  active.value = null
  field?.focus({ preventScroll: true })
}
async function open(field: 'start' | 'end') {
  if (active.value === field) {
    close()
    return
  }
  active.value = field
  await nextTick()
  popup.value?.scrollIntoView({ block: 'nearest' })
  calendar.value?.focusDay()
}
function pick(date: string) {
  if (active.value === 'start') {
    start.value = date
    if (end.value <= date || end.value > checkoutLimit(date)) end.value = offset(date, 1)
    open('end')
  } else {
    end.value = date
    close()
  }
}
function escape(event: KeyboardEvent) {
  if (!active.value) return
  event.preventDefault()
  event.stopPropagation()
  close()
}
useFieldDismiss(root, () => (active.value = null))
</script>
<template>
  <div ref="root" class="pair bookingDates" @keydown.esc="escape">
    <label v-for="field in fields" :key="field.name">
      {{ field.label }}
      <button
        type="button"
        class="dateField"
        :name="field.name"
        :value="field.date"
        :disabled="field.name === 'end' && unavailable"
        :aria-label="field.label + ', ' + field.date.split('-').reverse().join('.')"
        :aria-expanded="active === field.name"
        @click="open(field.name)"
      >
        {{ field.date.split('-').reverse().join('.') }}
        <Icon name="CalendarDays" :size="17" />
      </button>
    </label>
    <div
      v-if="active"
      ref="popup"
      class="calendarPopup"
      :aria-label="active === 'start' ? 'Выбор заезда' : 'Выбор выезда'"
      role="group"
    >
      <DateCalendar
        ref="calendar"
        :key="active"
        :value="active === 'start' ? start : end"
        :start="start"
        :end="unavailable || end > checkoutLimit(start) ? undefined : end"
        :min="active === 'end' ? offset(start, 1) : minDay"
        :max="active === 'end' ? checkoutLimit(start) : maxDay"
        :busy="active === 'start' ? nights.busy : undefined"
        @pick="pick"
      />
    </div>
  </div>
</template>
