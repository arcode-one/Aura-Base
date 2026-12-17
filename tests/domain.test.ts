import test from 'node:test'
import assert from 'node:assert/strict'
import {
  availability,
  bookingError,
  conflict,
  makeStay,
  occupancy,
  offset,
  price,
  span,
  totals,
  type Stay,
} from '../src/domain.ts'
import { demo } from '../src/demo.ts'
import { changeMonth, gridDays, occupiedNights } from '../src/calendar.ts'

const day = '2026-12-16'
const stay: Stay = {
  id: 100,
  room: 1,
  start: day,
  end: offset(day, 2),
  name: 'Тест',
  phone: '+70000000011',
  guests: 3,
  comment: '',
  arrived: false,
  cleaned: false,
}

test('Примеры не пересекаются и укладываются во вместимость домиков', () => {
  const stays = demo(day)
  for (const s of stays) assert.equal(bookingError(stays, s, s.id), '')
})
test('Загрузка и стоимость ночей рассчитаны по тарифам домиков', () => {
  const stats = totals([stay, { ...stay, room: 0, guests: 2 }, { ...stay, room: 2 }], day)
  assert.deepEqual(stats, { nights: 3, guests: 8, starts: 3, ends: 0, income: 67400 })
  assert.equal(occupancy(stats.nights), '60%')
})
test('Ночи по календарю, включая 29 февраля и границу года', () => {
  assert.equal(span('2024-02-28', '2024-03-01'), 2)
  assert.equal(offset('2026-12-31', 1), '2027-01-01')
  assert.equal(price(stay).replaceAll('\u00a0', ' '), '45 400 руб.')
  assert.equal(totals([stay], stay.end).income, 0)
})
test('Календарь начинается с понедельника и учитывает високосный февраль и смену года', () => {
  const days = gridDays('2024-02')
  assert.equal(days.length, 42)
  assert.equal(days[0], '2024-01-29')
  assert.equal(days[31], '2024-02-29')
  assert.equal(days.at(-1), '2024-03-10')
  assert.equal(gridDays('2024-01')[0], '2024-01-01')
  assert.equal(changeMonth('2026-12', 1), '2027-01')
  assert.equal(changeMonth('2027-01', -1), '2026-12')
})
test('При выборе дат учитываются домик, редактируемая бронь и ближайший заезд', () => {
  const future = { ...stay, id: 101, start: offset(day, 4), end: offset(day, 7) }
  const stays = [future, stay]
  const limit = offset(day, 18)
  const nights = occupiedNights(stays, stay.room)
  assert.ok(nights.busy(day))
  assert.ok(!nights.busy(stay.end))
  assert.equal(nights.lastCheckout(offset(day, -2), limit), day)
  assert.equal(nights.lastCheckout(stay.end, limit), future.start)
  assert.equal(nights.lastCheckout(future.end, limit), limit)
  assert.equal(occupiedNights(stays, 0).busy(day), false)
  const editing = occupiedNights(stays, stay.room, stay.id)
  assert.equal(editing.busy(day), false)
  assert.equal(editing.lastCheckout(offset(day, -2), limit), future.start)
})
test('Заезд и выезд соседних броней могут совпадать', () => {
  assert.equal(conflict([stay], 1, offset(day, -1), day), undefined)
  assert.equal(conflict([stay], 1, stay.end, offset(day, 3)), undefined)
  assert.equal(conflict([stay], 1, day, stay.end, 100), undefined)
  assert.equal(conflict([stay], 0, day, stay.end), undefined)
  for (const [a, b] of [
    [-1, 1],
    [0, 2],
    [1, 3],
    [-1, 3],
  ])
    assert.equal(conflict([stay], 1, offset(day, a), offset(day, b)), stay)
})
test('Ошибки при неверных датах, числе гостей и повторной брони', () => {
  assert.match(bookingError([], { ...stay, end: day }), /позже/)
  for (const guests of [0, 5, 1.5]) assert.match(bookingError([], { ...stay, guests }), /до 4/)
  assert.match(bookingError([stay], stay), /занят/)
})
test('На стыке броней сначала уборка, потом заселение', () => {
  const outgoing = { ...stay, id: 99, start: offset(day, -2), end: day, arrived: true }
  const stays = [outgoing, stay]
  assert.equal(availability(stays, 1, day).status, 'clean')
  outgoing.cleaned = true
  assert.equal(availability(stays, 1, day).status, 'waiting')
  assert.equal(availability(stays, 1, offset(day, 1)).status, 'occupied')
  assert.equal(availability(stays, 1, stay.end).status, 'clean')
  assert.equal(availability(stays, 1, offset(day, 3)).status, 'free')
  assert.deepEqual(totals(stays, day), { nights: 1, starts: 1, ends: 1, guests: 3, income: 22700 })
})
test('Смена домика сбрасывает заселение и уборку, изменение контакта сохраняет', () => {
  const done = { ...stay, arrived: true, cleaned: true }
  const edited = makeStay({ ...stay, name: 'Саша' }, done)
  assert.equal(edited.id, done.id)
  assert.equal(edited.arrived, true)
  assert.equal(edited.cleaned, true)
  const moved = makeStay({ ...stay, room: 2 }, done)
  assert.equal(moved.arrived, false)
  assert.equal(moved.cleaned, false)
})
