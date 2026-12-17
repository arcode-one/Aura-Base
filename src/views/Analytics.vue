<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { useResort } from '../stores/resort'
import { money, occupancy, offset, pretty, totals } from '../domain'
import DateHeading from '../components/DateHeading.vue'
import Metric from '../components/Metric.vue'
import IncomeChart from '../components/IncomeChart.vue'
const store = useResort()
const router = useRouter()
const { period, day } = storeToRefs(store)
const points = computed(() =>
  Array.from({ length: period.value }, (_, i) => {
    const date = offset(day.value, i - period.value + 1)
    return { date, ...totals(store.stays, date) }
  }),
)
function sum(field: 'income' | 'nights' | 'starts' | 'ends') {
  return points.value.reduce((a, t) => a + t[field], 0)
}
function showDay(date: string) {
  store.selectDay(date)
  router.push('/')
}
</script>
<template>
  <DateHeading title="Аналитика" />
  <section class="panel report">
    <div class="between">
      <h2>{{ pretty(points[0].date) }} – {{ pretty(day) }}</h2>
      <div class="switch">
        <button
          v-for="p in [7, 30] as const"
          :key="p"
          :data-do="'period:' + p"
          :class="{ chosen: p === period }"
          :aria-pressed="p === period"
          @click="period = p"
        >
          {{ p }} дней
        </button>
      </div>
    </div>
    <div class="summary">
      <Metric icon="Wallet" label="Стоимость ночей" :value="money(sum('income'))" />
      <Metric icon="House" label="Загрузка" :value="occupancy(sum('nights'), period)" />
      <Metric icon="LogIn" label="Заезды" :value="sum('starts')" />
      <Metric icon="LogOut" label="Выезды" :value="sum('ends')" />
    </div>
    <h2>Проживание по дням</h2>
    <IncomeChart :points="points" @select="showDay" />
    <p class="hint">
      Суммы рассчитаны по тарифам за забронированные ночи. Нажми на столбец, чтобы открыть сводку дня.
    </p>
  </section>
</template>
