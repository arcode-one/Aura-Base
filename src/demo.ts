import { cabins, offset, span, type Stay } from './domain.ts'

const people = [
  'Алексей Волков',
  'Анна Белова',
  'Мария Соколова',
  'Илья Смирнов',
  'Кирилл Орлов',
  'Дарья Зуева',
  'Егор Лебедев',
  'Нина Власова',
  'Роман Петров',
  'Ирина Савина',
  'Олег Миронов',
  'Елена Лукина',
  'Диана Шакирова',
  'Тимур Юсупов',
  'Никита Рябов',
  'Алина Леонова',
  'Денис Крылов',
  'Ольга Фомина',
  'Евгений Дроздов',
  'Софья Ершова',
  'Артём Громов',
  'Ксения Макарова',
  'Зоя Беляева',
  'Матвей Гусев',
  'Вера Блинова',
  'Дамир Галиев',
  'Эльвира Зайцева',
  'Андрей Морозов',
  'Игорь Белов',
  'Таисия Тихонова',
  'Руслан Сафин',
  'Светлана Попова',
  'Марат Абрамов',
  'Алёна Фёдорова',
  'Павел Семёнов',
  'Юлия Степанова',
  'Марина Королёва',
  'Иван Зорин',
  'Алиса Никитина',
  'Вадим Голубев',
  'Анастасия Лапина',
  'Антон Воронов',
  'Глеб Фролов',
  'Лилия Каримова',
]

const mod = (n: number, size: number) => ((n % size) + size) % size

// Все решения зависят от календарной даты. При сдвиге окна уже показанные брони не меняются.
function roll(day: number, salt: number) {
  let x = Math.imul(day + salt * 100003, 0x9e3779b1)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 2 ** 32
}

function roomFor(day: number) {
  // Меняем местами соседние заезды. До следующей очереди того же домика остаётся 3–7 дней.
  const pair = Math.floor(day / 2) * 2
  return mod(roll(pair, 1) < 0.5 ? pair + 1 - (day - pair) : day, cabins.length)
}

const historyDays = 90
const bookingHorizon = 30
const maxNights = 4
const epoch = '1970-01-01'
const firstWeekday = new Date(epoch).getUTCDay()
// Пиковый спрос на ночи пятницы и субботы.
const peak = (day: number) => [5, 6].includes(mod(day + firstWeekday, 7))

export function demo(today: string): Stay[] {
  const anchor = span(epoch, today)
  const stays: Stay[] = []
  // Включаем заезды до начала окна, если на первые дни попадает проживание или выезд.
  for (let i = -historyDays - maxNights; i <= bookingHorizon; i++) {
    const day = anchor + i
    const room = roomFor(day)
    const third = roll(day, 2) < (peak(day + 2) ? 0.98 : 0.62)
    const fourth = roomFor(day + 3) !== room && roll(day, 3) < (peak(day + 3) ? 0.94 : 0.14)
    const nights = fourth ? 4 : third ? 3 : 2
    // Иногда часть свободных ночей бронируют ближе к заезду.
    const split = nights > 2 && roll(day, 4) < 0.4
    function add(from: number, until: number) {
      const lead = from === 0 ? bookingHorizon : 3 + Math.floor(roll(day, 5) * 12)
      if (i + from > lead || i + until < -historyDays) return
      const start = offset(today, i + from)
      const end = offset(today, i + until)
      const person = mod(day * 7 + (from ? 1 : 0), people.length)
      const capacity = cabins[room].capacity
      const guests = 1 + Math.floor(roll(day, 6 + from) * capacity)
      stays.push({
        // Отрицательные номера не пересекаются со старыми примерами и ручными бронями.
        id: -Number(start.replaceAll('-', '') + room),
        room,
        start,
        end,
        name: people[person],
        phone: '+7 000 000-00-' + (10 + person),
        guests,
        arrived: start < today,
        cleaned: end < today,
        comment: '',
      })
    }
    add(0, split ? 2 : nights)
    if (split) add(2, nights)
  }
  return stays
}
