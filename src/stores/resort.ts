import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import {
  availability,
  bookingError,
  cabins,
  conflict,
  digits,
  makeStay,
  maxDay,
  minDay,
  offset,
  today,
  totals,
  type Booking,
  type Stay,
  type Status,
} from '../domain'
import { demo } from '../demo'
import type { MapPose } from '../map3d/scene'
import { readChanges, schedule, updateChanges, type Changes } from '../changes'

const key = 'aura-demo-v1'
function restore(): Changes {
  try {
    return readChanges(localStorage.getItem(key))
  } catch {
    return { stays: [], removed: [] }
  }
}

interface Guest {
  name: string
  phone: string
  visits: Stay[]
}
export type FormOptions = { room?: number; date?: string; edit?: Stay; repeat?: Guest }
type Dialog =
  | { type: 'filter' | 'reset' | 'map' }
  | { type: 'room'; room: number; date: string }
  | { type: 'booking'; options: FormOptions }
  | { type: 'guest'; guest: Guest }
  | { type: 'cancel'; stay: Stay }

export const useResort = defineStore('resort', () => {
  const current = ref(today())
  const day = ref(current.value)
  const changes = ref(restore())
  const examples = computed(() => demo(current.value))
  const stays = computed(() => schedule(examples.value, changes.value, current.value))
  const filter = ref<'all' | Status>('all')
  const mapFallback = ref(false)
  const mapElapsed = ref(0)
  const mapPose = ref<MapPose | null>(null)
  const period = ref<7 | 30>(7)
  const dialog = ref<Dialog | null>(null)
  const message = ref('')
  let timer: ReturnType<typeof setTimeout>

  const rooms = computed(() =>
    cabins.map((cabin, i) => ({ cabin, i, ...availability(stays.value, i, day.value) })),
  )
  const stats = computed(() => totals(stays.value, day.value))
  const contacts = computed(() => {
    const byPhone = new Map<string, Guest>()
    for (const s of [...stays.value].sort((a, b) => b.start.localeCompare(a.start))) {
      const id = digits(s.phone)
      if (!byPhone.has(id)) byPhone.set(id, { name: s.name, phone: s.phone, visits: [] })
      byPhone.get(id)!.visits.push(s)
    }
    return [...byPhone.values()].sort((a, b) => a.name.localeCompare(b.name, 'ru'))
  })
  function notify(text: string, duration = 3200) {
    clearTimeout(timer)
    message.value = text
    timer = setTimeout(() => (message.value = ''), duration)
  }
  function selectDay(value: string) {
    if (value < minDay || value > maxDay) {
      notify('Выбери дату с 1900 по 2099 год')
      return
    }
    day.value = value
  }
  function move(n: number) {
    selectDay(offset(day.value, n))
  }
  function refreshDay() {
    const now = today()
    if (now === current.value) return
    if (day.value === current.value) day.value = now
    current.value = now
  }
  function close() {
    dialog.value = null
  }
  function openRoom(room: number, date = day.value) {
    dialog.value = { type: 'room', room, date }
  }
  function openBooking(options: FormOptions = {}) {
    dialog.value = { type: 'booking', options }
  }
  function draftFor({ edit, repeat, date = day.value, room }: FormOptions): Booking {
    const firstFree = cabins.findIndex((_, i) => !conflict(stays.value, i, date, offset(date, 1)))
    const guest = edit ?? repeat
    return {
      room: edit?.room ?? room ?? Math.max(0, firstFree),
      start: edit?.start ?? date,
      end: edit?.end ?? offset(date, 1),
      name: guest?.name ?? '',
      phone: guest?.phone ?? '',
      guests: edit?.guests ?? 2,
      comment: edit?.comment ?? '',
    }
  }
  function commit(text: string, previous?: Stay, next?: Stay) {
    changes.value = updateChanges(changes.value, examples.value, previous, next)
    try {
      localStorage.setItem(key, JSON.stringify(changes.value))
    } catch {
      text += ' Данные сохраняются только до перезагрузки.'
    }
    close()
    notify(text)
  }
  function saveBooking(draft: Booking, edit?: Stay) {
    const error = bookingError(stays.value, draft, edit?.id)
    if (error) return error
    if (!draft.name.trim()) return 'Укажи имя гостя'
    const number = digits(draft.phone)
    if (number.length < 10 || number.length > 15) return 'Проверь номер телефона'
    const phone = stays.value.find((s) => digits(s.phone) === number)?.phone ?? draft.phone.trim()
    const entry = makeStay({ ...draft, name: draft.name.trim(), phone }, edit)
    if (!edit) {
      while (stays.value.some((s) => s.id === entry.id)) entry.id++
    }
    day.value = entry.start
    filter.value = 'all'
    commit(edit ? 'Изменения сохранены' : 'Бронь создана · ' + cabins[entry.room].id, edit, entry)
    return ''
  }
  function cancel(stay: Stay) {
    commit('Бронь отменена', stay)
  }
  function finishCleaning(departure: Stay) {
    commit('Домик готов к заезду', departure, { ...departure, cleaned: true })
    if (availability(stays.value, departure.room, departure.end).stay)
      openRoom(departure.room, departure.end)
  }
  function checkIn(stay: Stay) {
    if (availability(stays.value, stay.room, stay.start).status !== 'waiting') return
    commit('Гости заселены', stay, { ...stay, arrived: true })
  }
  function reset() {
    refreshDay()
    day.value = current.value
    changes.value = { stays: [], removed: [] }
    period.value = 7
    filter.value = 'all'
    commit('Демо восстановлено')
  }
  return {
    mapFallback,
    mapElapsed,
    mapPose,
    notify,
    stays,
    day,
    current,
    refreshDay,
    filter,
    period,
    dialog,
    message,
    rooms,
    stats,
    contacts,
    selectDay,
    move,
    close,
    openRoom,
    openBooking,
    draftFor,
    saveBooking,
    cancel,
    finishCleaning,
    checkIn,
    reset,
  }
})
