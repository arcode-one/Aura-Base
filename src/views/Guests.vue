<script setup lang="ts">
import { ref, computed } from 'vue'
import { cabins, digits, pretty } from '../domain'
import { useResort } from '../stores/resort'
import Icon from '../components/Icon.vue'
const store = useResort()
const query = ref('')
const matches = computed(() => {
  const needle = query.value.trim().toLowerCase(),
    phone = digits(needle)
  return store.contacts.filter(
    (g) => g.name.toLowerCase().includes(needle) || (phone && digits(g.phone).includes(phone)),
  )
})
</script>
<template>
  <div class="heading">
    <h1>Гости</h1>
    <label class="search">
      <Icon name="Search" :size="19" />
      <input v-model="query" type="search" placeholder="Имя или телефон" aria-label="Поиск гостей" />
    </label>
  </div>
  <section class="panel contacts">
    <div class="guest columns">
      <span>Гость</span>
      <span>Телефон</span>
      <span>Броней</span>
      <span>Последняя бронь</span>
    </div>
    <button
      v-for="guest in matches"
      :key="guest.phone"
      class="guest"
      :data-do="'guest:' + guest.visits[0].id"
      @click="store.dialog = { type: 'guest', guest }"
    >
      <b>{{ guest.name }}</b>
      <span>{{ guest.phone }}</span>
      <span>{{ guest.visits.length }}</span>
      <span class="lastDate">
        <span>{{ pretty(guest.visits[0].start) }}</span>
        <span>{{ cabins[guest.visits[0].room].id }}</span>
      </span>
      <Icon name="ChevronRight" :size="17" />
    </button>
    <p v-if="!matches.length" class="empty">Гостей с такими данными нет</p>
  </section>
</template>
