<script setup lang="ts">
import { computed, reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { bookingError, cabins, span, money } from '../domain'
import BookingDates from './BookingDates.vue'
import BookingSelect from './BookingSelect.vue'
import { useResort, type FormOptions } from '../stores/resort'

const props = defineProps<{ options: FormOptions }>()
const store = useResort()
const router = useRouter()
const draft = reactive(store.draftFor(props.options))
const submittedError = ref('')
const cabin = computed(() => cabins[draft.room])
const rooms = cabins.map((c, value) => ({ value, label: c.id + ' · ' + c.title }))
const guestCounts = computed(() =>
  Array.from({ length: cabin.value.capacity }, (_, i) => ({ value: i + 1, label: String(i + 1) })),
)
const nights = computed(() => Math.max(0, span(draft.start, draft.end) || 0))
const error = computed(
  () => bookingError(store.stays, draft, props.options.edit?.id) || submittedError.value,
)
watch(draft, () => (submittedError.value = ''))
function submit() {
  submittedError.value = store.saveBooking(draft, props.options.edit)
  if (!submittedError.value && router.currentRoute.value.path === '/guests') router.push('/bookings')
}
</script>
<template>
  <form id="booking" @submit.prevent="submit">
    <BookingSelect v-model="draft.room" name="room" label="Домик" :options="rooms" />
    <BookingDates
      v-model:start="draft.start"
      v-model:end="draft.end"
      :room="draft.room"
      :edit-id="options.edit?.id"
    />
    <label>
      Имя гостя
      <input
        v-model="draft.name"
        name="guest"
        autocomplete="off"
        required
        maxlength="45"
        pattern=".*\S.*"
        placeholder="Имя и фамилия"
      />
    </label>
    <div class="pair phone">
      <label>
        Телефон
        <input
          v-model="draft.phone"
          type="tel"
          name="phone"
          autocomplete="off"
          required
          maxlength="22"
          placeholder="+7 000 000-00-00"
        />
      </label>
      <BookingSelect v-model="draft.guests" name="guests" label="Гостей" :options="guestCounts" />
    </div>
    <label>
      Комментарий
      <input v-model="draft.comment" name="comment" maxlength="160" placeholder="Пожелания гостя" />
    </label>
    <div id="cost" aria-live="polite">
      <span>{{ nights }} × {{ money(cabin.rate) }}</span>
      <strong>{{ money(cabin.rate * nights) }}</strong>
    </div>
    <div class="error" role="alert">{{ error }}</div>
    <button class="btn light full" type="submit">
      {{ options.edit ? 'Сохранить изменения' : 'Создать бронь' }}
    </button>
  </form>
</template>
