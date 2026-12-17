<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { availability, cabins, maxDay, offset, pretty, statusNames } from '../domain'
import { image } from '../images'
import { useResort } from '../stores/resort'
import DateHeading from '../components/DateHeading.vue'
import Icon from '../components/Icon.vue'
import Badge from '../components/Badge.vue'
const store = useResort()
const mobile = matchMedia('(max-width:699px)')
const count = ref(mobile.matches ? 3 : 7)
const resize = () => (count.value = mobile.matches ? 3 : 7)
mobile.addEventListener('change', resize)
onBeforeUnmount(() => mobile.removeEventListener('change', resize))
const dates = computed(() => Array.from({ length: count.value }, (_, i) => offset(store.day, i)))
const rows = computed(() =>
  cabins.map((cabin, i) => ({
    cabin,
    i,
    cells: dates.value.map((date) => {
      const { status, stay } = availability(store.stays, i, date)
      return {
        date,
        status,
        stay,
        title: cabin.id + ' · ' + pretty(date) + ' · ' + (stay?.name ?? statusNames[status]),
      }
    }),
  })),
)
</script>
<template>
  <DateHeading title="Бронирования" />
  <section class="panel calendar">
    <div class="between">
      <h2>Календарь</h2>
      <div class="controls">
        <button
          class="circle"
          :data-do="'move:-' + count"
          :aria-label="'Назад на ' + count + ' дн.'"
          @click="store.move(-count)"
        >
          <Icon name="ChevronLeft" />
        </button>
        <button
          class="circle"
          :data-do="'move:' + count"
          :aria-label="'Вперёд на ' + count + ' дн.'"
          @click="store.move(count)"
        >
          <Icon name="ChevronRight" />
        </button>
      </div>
    </div>
    <div class="grid" :style="{ '--days': count }">
      <small>Домик</small>
      <div v-for="date in dates" :key="date" class="weekday" :class="{ now: date === store.current }">
        <small>{{ pretty(date, { weekday: 'short' }) }}</small>
        <b>{{ pretty(date, { day: 'numeric', month: 'short' }).replace('.', '') }}</b>
      </div>
      <template v-for="{ cabin, i, cells } in rows" :key="cabin.id">
        <div class="cabinLabel">
          <img class="thumb" :src="image(cabin.id)" alt="" />
          <b>{{ cabin.id }}</b>
        </div>
        <button
          v-for="{ status, stay, title, date } in cells"
          :key="date"
          class="cell"
          :class="status"
          :data-do="'cell:' + i + ':' + date"
          :title="title"
          :aria-label="title"
          :disabled="date > maxDay"
          @click="status === 'free' ? store.openBooking({ room: i, date }) : store.openRoom(i, date)"
        >
          <template v-if="stay">
            <span>{{ stay.name.split(' ')[0] }}</span>
            <small>{{ statusNames[status] }}</small>
          </template>
          <Icon v-else-if="status === 'clean'" name="Sparkles" />
          <Icon v-else name="Plus" :size="17" />
        </button>
      </template>
    </div>
    <div class="legend"><Badge v-for="(_, key) in statusNames" :key="key" :status="key" /></div>
  </section>
</template>
