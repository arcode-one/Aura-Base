import { cabins, conflict, type Stay } from './domain.ts'

// Сохраняем только ручные брони, изменённые строки и отмены.
export interface Changes {
  stays: Stay[]
  removed: number[]
}

export function readChanges(raw: string | null): Changes {
  const saved = JSON.parse(raw ?? 'null')
  // В старой версии хранился весь календарь без признака ручного изменения.
  // Оставляем его записи с исходными датами и дополняем свободные интервалы.
  const stays = Array.isArray(saved?.stays)
    ? saved.stays.filter(
        (s: Stay) =>
          Number.isSafeInteger(s?.id) &&
          cabins[s.room] &&
          typeof s.name === 'string' &&
          typeof s.phone === 'string' &&
          typeof s.start === 'string' &&
          typeof s.end === 'string' &&
          s.start < s.end,
      )
    : []
  const removed = Array.isArray(saved?.removed) ? saved.removed.filter(Number.isSafeInteger) : []
  return { stays, removed }
}

export function schedule(examples: Stay[], changes: Changes, today: string): Stay[] {
  const hidden = new Set([...changes.removed, ...changes.stays.map((s) => s.id)])
  const automatic = examples.filter(
    (s) => !hidden.has(s.id) && !conflict(changes.stays, s.room, s.start, s.end),
  )
  const manual = changes.stays.map((s) => ({
    ...s,
    arrived: s.arrived || s.start < today,
    cleaned: s.cleaned || s.end < today,
  }))
  return [...automatic, ...manual]
}

export function updateChanges(
  changes: Changes,
  examples: Stay[],
  previous?: Stay,
  next?: Stay,
): Changes {
  const stays = changes.stays.filter((s) => s.id !== previous?.id)
  const removed = new Set(changes.removed)
  if (previous) {
    // При переносе или отмене освобождаем даты, даже если за это время
    // под ручной бронью мог бы появиться новый пример.
    if (previous.id < 0 && !next) removed.add(previous.id)
    for (const s of examples) {
      if (s.id !== previous.id && conflict([previous], s.room, s.start, s.end)) removed.add(s.id)
    }
  }
  if (next) stays.push(next)
  return { stays, removed: [...removed] }
}
