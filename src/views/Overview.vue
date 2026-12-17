<script setup lang="ts">
import { computed, ref } from 'vue'
import { storeToRefs } from 'pinia'
import { cabins, occupancy, statusNames } from '../domain'
import { image } from '../images'
import { useResort } from '../stores/resort'
import DateHeading from '../components/DateHeading.vue'
import TerritoryMap from '../components/TerritoryMap.vue'
import Badge from '../components/Badge.vue'
import Icon from '../components/Icon.vue'
import Metric from '../components/Metric.vue'
const store = useResort()
const { stats, filter } = storeToRefs(store)
const highlight = ref<number | null>(null)
const list = computed(() =>
  store.rooms.filter((r) => filter.value === 'all' || filter.value === r.status),
)
</script>
<template>
  <DateHeading title="Карта территории" />
  <div class="layout">
    <TerritoryMap v-model="highlight" />
    <section class="panel cabins">
      <div class="between">
        <h2>Домики</h2>
        <button
          class="circle filter"
          :class="{ active: filter !== 'all' }"
          data-do="filter"
          aria-label="Фильтр по статусу"
          @click="store.dialog = { type: 'filter' }"
        >
          <Icon name="ListFilter" />
        </button>
      </div>
      <button v-if="filter !== 'all'" class="clear" data-do="filter:all" @click="filter = 'all'">
        {{ statusNames[filter] }}
        <Icon name="X" :size="16" />
      </button>
      <div class="roomList">
        <button
          v-for="{ cabin, stay, status, i } in list"
          :key="cabin.id"
          class="room"
          :class="{ highlight: highlight === i }"
          :data-room="i"
          :data-do="'room:' + i"
          @mouseenter="highlight = i"
          @mouseleave="highlight = null"
          @focus="highlight = i"
          @blur="highlight = null"
          @click="store.openRoom(i)"
        >
          <img class="thumb" :src="image(cabin.id)" alt="" />
          <span class="info">
            <b>{{ cabin.id }}</b>
            <small>{{ stay?.name ?? 'До ' + cabin.capacity + ' гостей' }}</small>
          </span>
          <Badge :status="status" />
          <Icon name="ChevronRight" :size="17" />
        </button>
        <p v-if="!list.length" class="empty">На эту дату таких домиков нет.</p>
      </div>
    </section>
  </div>
  <div class="panel summary">
    <Metric
      icon="House"
      label="Загрузка"
      :value="occupancy(stats.nights)"
      :extra="stats.nights + ' из ' + cabins.length + ' домиков'"
    />
    <Metric icon="UsersRound" label="Гости" :value="stats.guests" />
    <Metric icon="LogIn" label="Заезды" :value="stats.starts" />
    <Metric icon="LogOut" label="Выезды" :value="stats.ends" />
  </div>
</template>
