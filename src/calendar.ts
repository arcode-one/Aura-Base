import { offset, type Stay } from './domain.ts'

// ISO-даты считаем в UTC так же, как ночи в бронированиях.
export function gridDays(month: string) {
  const first = month + '-01'
  const leading = (new Date(first).getUTCDay() + 6) % 7
  return Array.from({ length: 42 }, (_, i) => offset(first, i - leading))
}

export function changeMonth(month: string, step: number) {
  const first = new Date(month + '-01')
  first.setUTCMonth(first.getUTCMonth() + step)
  return first.toISOString().slice(0, 7)
}

export function occupiedNights(stays: Stay[], room: number, editId?: number) {
  const bookings = stays.filter((s) => s.room === room && s.id !== editId)
  return {
    busy: (day: string) => bookings.some((s) => s.start <= day && day < s.end),
    // В первый день следующей брони разрешён выезд, но уже нельзя остаться на ночь.
    lastCheckout(start: string, limit: string) {
      return bookings.reduce((last, s) => (s.start > start && s.start < last ? s.start : last), limit)
    },
  }
}
