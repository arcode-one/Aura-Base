import { test } from 'node:test'
import assert from 'node:assert/strict'
import { demo } from '../src/demo.ts'
import { availability, bookingError, conflict, offset, totals, type Stay } from '../src/domain.ts'
import { readChanges, schedule, updateChanges } from '../src/changes.ts'

const today = '2028-02-29'
const examples = demo(today)

test('Окно демо охватывает 90 дней истории, сегодня и 30 дней вперёд', () => {
  for (const date of [today, '2026-12-31', '2035-09-10']) {
    const rows = demo(date)
    assert.deepEqual(rows, demo(date))
    assert.equal(new Set(rows.map((s) => s.id)).size, rows.length)
    for (const s of rows) {
      assert.ok(s.end >= offset(date, -90) && s.start <= offset(date, 30))
      assert.equal(bookingError(rows, s, s.id), '')
      assert.equal(s.arrived, s.start < date)
      assert.equal(s.cleaned, s.end < date)
    }
    for (let i = -90; i <= 30; i++) {
      const t = totals(rows, offset(date, i))
      assert.ok(t.nights > 0 && t.nights < 5 && t.income > 0)
    }
  }
})

test('День за днём добавляются новые брони, существующие не сдвигаются', () => {
  let prev = examples
  let lateBookings = 0
  let peak = 0
  let regular = 0
  for (let n = 1; n <= 91; n++) {
    const date = offset(today, n)
    const rows = demo(date)
    const byId = new Map(rows.map((s) => [s.id, s]))
    const known = new Set(prev.map((s) => s.id))
    assert.equal(known.size, prev.length)
    for (const s of prev) {
      if (s.end >= offset(date, -90)) {
        assert.deepEqual(byId.get(s.id), { ...s, arrived: s.start < date, cleaned: s.end < date })
      }
    }
    const added = rows.filter((s) => !known.has(s.id))
    assert.ok(added.some((s) => s.start === offset(date, 30)))
    lateBookings += added.filter((s) => s.start < offset(date, 15)).length
    const t = totals(rows, date)
    if ([5, 6].includes(new Date(date).getUTCDay())) peak += t.nights
    else regular += t.nights
    prev = rows
  }
  assert.ok(lateBookings > 0)
  assert.ok(peak / 26 > regular / 65)
})

test('Правки, перенос, заселение, уборка и отмена переживают смену дня и перезагрузку', () => {
  const original = examples.find((s) => s.start === today)!
  const completed = examples.find((s) => s.end >= today && s.id !== original.id)!
  const moved = { ...original, start: offset(today, 44), end: offset(today, 46), name: 'Другой гость' }
  let changes = updateChanges(readChanges(null), examples, original, { ...original, arrived: true })
  changes = updateChanges(changes, examples, completed, { ...completed, cleaned: true })
  const restored = schedule(examples, readChanges(JSON.stringify(changes)), today)
  assert.ok(restored.find((s) => s.id === original.id)?.arrived)
  assert.ok(restored.find((s) => s.id === completed.id)?.cleaned)
  changes = updateChanges(changes, examples, original, moved)
  const tomorrow = offset(today, 1)
  const rows = schedule(demo(tomorrow), readChanges(JSON.stringify(changes)), tomorrow)
  assert.deepEqual(
    rows.filter((s) => s.id === original.id),
    [moved],
  )
  assert.equal(availability(rows, original.room, today).stay, undefined)
  changes = updateChanges(changes, demo(tomorrow), moved)
  const after = schedule(demo(tomorrow), readChanges(JSON.stringify(changes)), tomorrow)
  assert.equal(
    after.some((s) => s.id === original.id),
    false,
  )
  assert.deepEqual(schedule(examples, readChanges(null), today), examples)
})

test('Бронь за пределами окна приоритетнее автоматической даже через год', () => {
  const later = offset(today, 365)
  const future = demo(later)
  const target = future.find((s) => s.start === later)!
  const manual: Stay = { ...target, id: 1700000000000, name: 'Свой гость' }
  const changes = updateChanges(readChanges(null), examples, undefined, manual)
  const loaded = readChanges(JSON.stringify(changes))
  const rows = schedule(future, loaded, later)
  assert.deepEqual(conflict(rows, manual.room, manual.start, manual.end), manual)
  assert.equal(bookingError(rows, manual, manual.id), '')
  assert.ok(rows.some((s) => s.start === offset(later, 30)))
  const cancelled = updateChanges(loaded, future, manual)
  assert.equal(
    conflict(schedule(future, cancelled, later), manual.room, manual.start, manual.end),
    undefined,
  )
})

test('Снимок старой версии дополняется, сохранённые гости и даты остаются', () => {
  const sample = examples.find((s) => s.start === today)!
  const old = { ...sample, id: 3, name: 'Из старой версии', comment: 'Сохранить' }
  const manual = { ...sample, id: 1723456789000, room: (sample.room + 1) % 5, name: 'Ручная бронь' }
  const changes = readChanges(JSON.stringify({ stays: [old, manual] }))
  const rows = schedule(examples, changes, today)
  for (const s of [old, manual]) {
    assert.deepEqual(
      rows.find((r) => r.id === s.id),
      s,
    )
    assert.equal(bookingError(rows, s, s.id), '')
  }
  assert.ok(rows.some((s) => s.start === offset(today, 30)))
})
