<script setup lang="ts">
import { computed } from 'vue'
import { availability, cabins, money, pretty, price } from '../domain'
import { image } from '../images'
import { useResort } from '../stores/resort'
import VisitRow from './VisitRow.vue'
import Icon from './Icon.vue'
import Badge from './Badge.vue'
const props = defineProps<{ room: number; date: string }>()
const store = useResort()
const cabin = computed(() => cabins[props.room])
const info = computed(() => availability(store.stays, props.room, props.date))
const nextVisit = computed(
  () =>
    store.stays
      .filter((s) => s.room === props.room && s.start > props.date)
      .sort((a, b) => a.start.localeCompare(b.start))[0],
)
</script>
<template>
  <img class="cover" :src="image(cabin.id)" :alt="cabin.title" />
  <div class="between">
    <h3>{{ cabin.title }}</h3>
    <Badge :status="info.status" />
  </div>
  <p>
    До {{ cabin.capacity }} гостей · {{ money(cabin.rate) }} за ночь
    <br />
    {{ cabin.features }}
  </p>
  <div v-if="info.departure" class="detail">
    Выезд {{ pretty(date) }}
    <b>{{ info.departure.name }}</b>
  </div>
  <button
    v-if="info.status === 'clean' && info.departure"
    class="btn light full"
    :data-do="'clean:' + info.departure.id"
    @click="store.finishCleaning(info.departure)"
  >
    <Icon name="Check" />
    Уборка завершена
  </button>
  <template v-if="info.stay">
    <div class="detail">
      <b>{{ info.stay.name }}</b>
      <span>Гостей · {{ info.stay.guests }}</span>
    </div>
    <div class="detail">
      {{ pretty(info.stay.start) }} – {{ pretty(info.stay.end) }}
      <b>{{ price(info.stay) }}</b>
    </div>
    <p>
      {{ info.stay.phone }}
      <template v-if="info.stay.comment">
        <br />
        {{ info.stay.comment }}
      </template>
    </p>
    <button
      v-if="info.status === 'waiting'"
      class="btn light full"
      :data-do="'arrive:' + info.stay.id"
      @click="store.checkIn(info.stay)"
    >
      <Icon name="LogIn" />
      Заселить гостей
    </button>
    <div class="actions">
      <button
        class="btn"
        :data-do="'edit:' + info.stay.id"
        @click="store.openBooking({ edit: info.stay })"
      >
        <Icon name="Pencil" :size="17" />
        Изменить
      </button>
      <button
        class="btn"
        :data-do="'cancel:' + info.stay.id"
        @click="store.dialog = { type: 'cancel', stay: info.stay }"
      >
        Отменить бронь
      </button>
    </div>
  </template>
  <button
    v-else
    class="btn full"
    :class="{ light: info.status !== 'clean' }"
    :data-do="'new:' + room + ':' + date"
    @click="store.openBooking({ room, date })"
  >
    <Icon name="Plus" />
    Новая бронь
  </button>
  <template v-if="nextVisit">
    <h3>Следующая бронь</h3>
    <VisitRow :stay="nextVisit" />
  </template>
</template>
