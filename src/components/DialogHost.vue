<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { storeToRefs } from 'pinia'
import { cabins, pretty, statusNames } from '../domain'
import { useResort } from '../stores/resort'
import Icon from './Icon.vue'
import Badge from './Badge.vue'
import VisitRow from './VisitRow.vue'
import BookingForm from './BookingForm.vue'
import RoomDetails from './RoomDetails.vue'
import TerritoryMap from './TerritoryMap.vue'
const store = useResort()
const { dialog } = storeToRefs(store)
const router = useRouter()
const host = ref<HTMLDialogElement>()
const title = computed(() => {
  const modal = dialog.value
  switch (modal?.type) {
    case 'room':
      return 'Домик ' + cabins[modal.room].id
    case 'booking':
      return modal.options.edit ? 'Изменить бронь' : 'Новая бронь'
    case 'guest':
      return modal.guest.name
    case 'cancel':
      return 'Отменить бронь?'
    case 'filter':
      return 'Статус домика'
    case 'reset':
      return 'Сбросить демо?'
    case 'map':
      return 'Карта территории'
  }
})
watch(
  dialog,
  (modal) => {
    const el = host.value!
    if (!modal) {
      el.close()
      return
    }
    if (!el.open) el.showModal()
    else el.querySelector('button')?.focus({ preventScroll: true })
    el.scrollTop = 0
  },
  { flush: 'post' },
)
function backdrop(e: MouseEvent) {
  const r = host.value!.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    store.close()
}
function applyFilter(filter: typeof store.filter) {
  store.filter = filter
  store.close()
}
function restore() {
  store.reset()
  router.push('/')
}
</script>
<template>
  <dialog
    ref="host"
    aria-labelledby="modalTitle"
    :class="{ mapModal: dialog?.type === 'map' }"
    @cancel.prevent="store.close"
    @click.self="backdrop"
  >
    <template v-if="dialog?.type === 'map'">
      <h2 class="sr" id="modalTitle">{{ title }}</h2>
      <TerritoryMap large />
    </template>
    <template v-else-if="dialog">
      <div class="between">
        <h2 id="modalTitle">{{ title }}</h2>
        <button class="circle" data-do="close" aria-label="Закрыть" @click="store.close">
          <Icon name="X" />
        </button>
      </div>
      <RoomDetails v-if="dialog.type === 'room'" :room="dialog.room" :date="dialog.date" />
      <BookingForm v-else-if="dialog.type === 'booking'" :options="dialog.options" />
      <template v-else-if="dialog.type === 'guest'">
        <p>{{ dialog.guest.phone }}</p>
        <button
          class="btn light"
          :data-do="'repeat:' + dialog.guest.visits[0].id"
          @click="store.openBooking({ repeat: dialog.guest })"
        >
          <Icon name="Plus" />
          Новая бронь
        </button>
        <h3>Все бронирования</h3>
        <VisitRow v-for="s in dialog.guest.visits" :key="s.id" :stay="s" />
      </template>
      <template v-else-if="dialog.type === 'filter'">
        <button class="choice" data-do="filter:all" @click="applyFilter('all')">
          Все домики
          <Icon v-if="store.filter === 'all'" name="Check" />
        </button>
        <button
          v-for="(_, key) in statusNames"
          :key="key"
          class="choice"
          :data-do="'filter:' + key"
          @click="applyFilter(key)"
        >
          <Badge :status="key" />
          <Icon v-if="store.filter === key" name="Check" />
        </button>
      </template>
      <template v-else-if="dialog.type === 'cancel'">
        <p>
          {{ dialog.stay.name }} · {{ cabins[dialog.stay.room].id }}
          <br />
          {{ pretty(dialog.stay.start) }} – {{ pretty(dialog.stay.end) }}
        </p>
        <div class="actions">
          <button class="btn" @click="store.close">Оставить</button>
          <button
            class="btn light"
            :data-do="'remove:' + dialog.stay.id"
            @click="store.cancel(dialog.stay)"
          >
            Отменить бронь
          </button>
        </div>
      </template>
      <template v-else-if="dialog.type === 'reset'">
        <p>Созданные в этом браузере брони и изменения будут удалены. Вернётся демо на сегодня.</p>
        <div class="actions">
          <button class="btn" @click="store.close">Отмена</button>
          <button class="btn light" data-do="restore" @click="restore">Сбросить</button>
        </div>
      </template>
    </template>
  </dialog>
</template>
