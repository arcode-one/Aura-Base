<script setup lang="ts">
import { cabins, pretty, price, type Stay } from '../domain'
import { image } from '../images'
import { useResort } from '../stores/resort'
import Icon from './Icon.vue'
defineProps<{ stay: Stay }>()
const store = useResort()
</script>
<template>
  <button class="visit" :data-do="'visit:' + stay.id" @click="store.openRoom(stay.room, stay.start)">
    <img class="thumb" :src="image(cabins[stay.room].id)" alt="" />
    <span class="info">
      <b>{{ cabins[stay.room].id }} · {{ pretty(stay.start) }} – {{ pretty(stay.end) }}</b>
      <small>{{ price(stay) }}</small>
    </span>
    <Icon name="ChevronRight" :size="18" />
  </button>
</template>
