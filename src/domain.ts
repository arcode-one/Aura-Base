export interface Stay {
  id: number
  room: number
  start: string
  end: string
  name: string
  phone: string
  guests: number
  arrived: boolean
  cleaned: boolean
  comment: string
}
export type Booking = Omit<Stay, 'id' | 'arrived' | 'cleaned'>
export const cabins = [
  {
    id: 'A-01',
    title: 'Тишина на двоих',
    capacity: 2,
    rate: 19800,
    features: 'Приватная баня, терраса',
    map: { x: 21, y: 7, width: 21, roofX: 44, roofY: 12 },
  },
  {
    id: 'A-02',
    title: 'Закат на четверых',
    capacity: 4,
    rate: 22700,
    features: 'Горячий чан, вид на закат',
    map: { x: 50, y: 3.5, width: 22, roofX: 33, roofY: 16 },
  },
  {
    id: 'A-03',
    title: 'Вечер у огня',
    capacity: 6,
    rate: 24900,
    features: 'Тёплый бассейн, мангальная зона',
    map: { x: 79, y: 6, width: 23, roofX: 39, roofY: 16 },
  },
  {
    id: 'A-04',
    title: 'Свой спа в лесу',
    capacity: 6,
    rate: 26600,
    features: 'Баня, чан и тёплый бассейн',
    map: { x: 28, y: 41.5, width: 30, roofX: 59, roofY: 8 },
  },
  {
    id: 'A-05',
    title: 'Дом для своих',
    capacity: 8,
    rate: 29400,
    features: 'Просторная гостиная, баня и бассейн',
    map: { x: 72, y: 44.6, width: 33, roofX: 28, roofY: 9 },
  },
]
export const statusNames = { occupied: 'Занят', free: 'Свободен', waiting: 'Заезд', clean: 'Уборка' }
export type Status = keyof typeof statusNames
export const minDay = '1900-01-01',
  maxDay = '2099-12-30'
export const today = () =>
  new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Moscow' }).format(new Date())
const dateObj = (day: string) => new Date(day + 'T00:00:00Z')
export const offset = (day: string, n: number) =>
  new Date(+dateObj(day) + n * 86400000).toISOString().slice(0, 10)
export const span = (start: string, end: string) =>
  Math.round((+dateObj(end) - +dateObj(start)) / 86400000)
export const pretty = (
  date: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'long' },
) =>
  dateObj(date)
    .toLocaleDateString('ru-RU', { ...options, timeZone: 'UTC' })
    .replace(/ г\.$/, '')
export const money = (n: number) => n.toLocaleString('ru-RU') + ' руб.'
export const price = (s: Booking) => money(cabins[s.room].rate * span(s.start, s.end))
export const digits = (s: string) => s.replace(/\D/g, '')
export const occupancy = (nights: number, days = 1) =>
  Math.round((100 * nights) / (cabins.length * days)) + '%'

// Ночь относится к дате её начала. В день выезда возможен следующий заезд.
const during = (s: Stay, d: string) => s.start <= d && s.end > d
export function conflict(stays: Stay[], room: number, start: string, end: string, except?: number) {
  return stays.find((s) => s.id !== except && s.room === room && start < s.end && end > s.start)
}
export function availability(stays: Stay[], room: number, date: string) {
  const stay = stays.find((s) => s.room === room && during(s, date))
  const departure = stays.find((s) => s.room === room && s.end === date)
  let status: Status = 'free'
  if (departure && !departure.cleaned) status = 'clean'
  if (stay) {
    if (stay.start !== date || stay.arrived) status = 'occupied'
    else if (status !== 'clean') status = 'waiting'
  }
  return { stay, departure, status }
}
export function totals(stays: Stay[], date: string) {
  const active = stays.filter((s) => during(s, date))
  return {
    nights: active.length,
    income: active.reduce((a, s) => a + cabins[s.room].rate, 0),
    guests: active.reduce((a, s) => a + s.guests, 0),
    starts: active.filter((s) => s.start === date).length,
    ends: stays.filter((s) => s.end === date).length,
  }
}
export function bookingError(stays: Stay[], draft: Booking, except?: number) {
  const { start, end, room, guests } = draft
  const c = cabins[room]
  if (!start || start < minDay || start > maxDay) return 'Проверь дату заезда'
  if (!end || !(span(start, end) > 0) || end > offset(maxDay, 1)) return 'Выезд должен быть позже заезда'
  const busy = conflict(stays, room, start, end, except)
  if (busy)
    return `${c.id} занят с ${pretty(busy.start)} до ${pretty(busy.end)}. Выбери другие даты или домик.`
  if (!Number.isInteger(guests) || guests < 1 || guests > c.capacity)
    return `В ${c.id} можно разместить от 1 до ${c.capacity} гостей.`
  return ''
}
export function makeStay(draft: Booking, previous?: Stay): Stay {
  const same = previous?.room === draft.room
  return {
    ...draft,
    id: previous?.id ?? Date.now(),
    arrived: !!(same && previous.start === draft.start && previous.arrived),
    cleaned: !!(same && previous.end === draft.end && previous.cleaned),
  }
}
