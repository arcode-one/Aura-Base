<script setup lang="ts">
import { nextTick, ref, useId } from 'vue'
import { pretty } from '../domain'
import { useResort } from '../stores/resort'
import { useFieldDismiss } from '../useFieldDismiss'
import DateCalendar from './DateCalendar.vue'
import Icon from './Icon.vue'
defineProps<{ title: string }>()
const store = useResort()
const id = useId()
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const dropdown = ref<HTMLElement>()
const calendar = ref<InstanceType<typeof DateCalendar>>()
const expanded = ref(false)

useFieldDismiss(root, () => (expanded.value = false))

async function toggle() {
  expanded.value = !expanded.value
  if (expanded.value) {
    await nextTick()
    dropdown.value?.scrollIntoView({ block: 'nearest' })
    calendar.value?.focusDay()
  }
}
function close() {
  if (!expanded.value) return
  expanded.value = false
  trigger.value?.focus({ preventScroll: true })
}
function pick(date: string) {
  store.selectDay(date)
  close()
}
</script>
<template>
  <div class="heading">
    <h1>{{ title }}</h1>
    <div class="dateNav">
      <button
        class="btn today"
        data-do="today"
        :disabled="store.day === store.current"
        @click="store.selectDay(store.current)"
      >
        Сегодня
      </button>
      <div class="dateBox">
        <button class="arrow" data-do="move:-1" aria-label="Предыдущий день" @click="store.move(-1)">
          <Icon name="ChevronLeft" />
        </button>
        <div ref="root" class="datePicker" @keydown.esc="close">
          <button
            ref="trigger"
            class="pick"
            data-do="date"
            :aria-expanded="expanded"
            :aria-controls="expanded ? id : undefined"
            @click="toggle"
          >
            <Icon name="CalendarDays" :size="18" />
            {{ pretty(store.day, { day: 'numeric', month: 'long', year: 'numeric' }) }}
          </button>
          <div
            v-if="expanded"
            :id="id"
            ref="dropdown"
            class="dateDropdown"
            role="group"
            aria-label="Выбор даты"
          >
            <DateCalendar ref="calendar" :value="store.day" @pick="pick" />
          </div>
        </div>
        <button class="arrow" data-do="move:1" aria-label="Следующий день" @click="store.move(1)">
          <Icon name="ChevronRight" />
        </button>
      </div>
    </div>
  </div>
</template>
