import { areas, kinds, perks, stays, type Room } from './catalog.ts'
export const today = () => new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Seoul' }).format(new Date())
export const date = (iso: string) => new Date(`${iso}T00:00:00Z`)
export const add = (iso: string, days: number) =>
  new Date(+date(iso) + days * 86400000).toISOString().slice(0, 10)
export const short = (d: string) =>
  `${Number(d.slice(5, 7))}. ${Number(d.slice(8))} (${'일월화수목금토'[date(d).getUTCDay()]})`
export type Query = {
  area: number
  start: string
  end: string
  adults: number
  units: number
  limit: number
  types: string[]
  options: string[]
  order: number
  list: boolean
}
export const defaults = (now = today()): Query => ({
  area: 0,
  start: add(now, 7),
  end: add(now, 9),
  adults: 2,
  units: 1,
  limit: 500000,
  types: [],
  options: [],
  order: 0,
  list: false,
})
export const nights = (q: Query) => (+date(q.end) - +date(q.start)) / 86400000
export function datesValid(start: string, end: string, now = today()) {
  return (
    [start, end].every((v) => /^\d{4}-\d\d-\d\d$/.test(v) && Number.isFinite(+date(v)) && add(v, 0) === v) &&
    start >= now &&
    start <= add(now, 365) &&
    end > start &&
    end <= add(start, 14)
  )
}
export function parse(search: string, now = today()) {
  const params = new URLSearchParams(search)
  const q = defaults(now)
  for (const [key, lo, hi] of [
    ['area', 0, areas.length - 1],
    ['adults', 1, 8],
    ['units', 1, 2],
    ['limit', 0, 500000],
    ['order', 0, 3],
  ] as const) {
    const n = Number(params.get(key))
    if (params.get(key)?.trim() && Number.isInteger(n) && n >= lo && n <= hi) q[key] = n
  }
  const start = params.get('start') || '',
    end = params.get('end') || ''
  if (datesValid(start, end, now)) {
    q.start = start
    q.end = end
  }
  q.adults = Math.min(q.units * 4, Math.max(q.units, q.adults))
  q.types = kinds.filter((x) => params.getAll('types').includes(x))
  q.options = perks.filter((x) => params.getAll('options').includes(x))
  q.list = params.get('list') === '1'
  return q
}
export function encode(q: Query) {
  const params = new URLSearchParams()
  for (const [k, v] of Object.entries(q)) {
    if (Array.isArray(v)) {
      for (const item of v) params.append(k, item)
    } else if (v || k === 'limit') params.set(k, v === true ? '1' : String(v))
  }
  return `?${params.toString()}`
}
export function quote(room: Room, q: Query) {
  let weekend = 0
  for (let day = q.start; day < q.end; day = add(day, 1)) {
    if ([5, 6].includes(date(day).getUTCDay())) weekend += 20000 * q.units
  }
  const base = room.price * nights(q) * q.units
  const extra = Math.max(0, q.adults - 2 * q.units) * 15000 * nights(q)
  const total = base + weekend + extra
  return { base, weekend, extra, total, night: Math.ceil(total / nights(q) / q.units) }
}
export type Receipt = {
  id: string
  key: string
  roomId: string
  start: string
  end: string
  units: number
  adults: number
  total: number
  cancelled: boolean
}
export function available(room: Room, q: Query, history: Receipt[]) {
  if (q.adults > room.capacity * q.units) return false
  for (let day = q.start; day < q.end; day = add(day, 1)) {
    const taken = history
      .filter((b) => b.roomId === room.id && !b.cancelled && b.start <= day && day < b.end)
      .reduce((s, b) => s + b.units, 0)
    if (room.stock - taken < q.units) return false
  }
  return true
}
export function results(q: Query, history: Receipt[]) {
  return stays
    .filter((s) => (!q.area || s.area === q.area) && (!q.types.length || q.types.includes(s.kind)))
    .flatMap((stay) => {
      const room = stay.rooms.find(
        (r) =>
          available(r, q, history) &&
          q.options.every((o) => r.features.some((f) => f === o)) &&
          (q.limit === 500000 || quote(r, q).night <= q.limit),
      )
      return room ? [{ stay, room, price: quote(room, q) }] : []
    })
    .sort(
      (a, b) =>
        [0, a.price.total - b.price.total, b.price.total - a.price.total, b.stay.score - a.stay.score][
          q.order
        ],
    )
}
export function toggle(list: string[], item: string) {
  return list.includes(item) ? list.filter((x) => x !== item) : [...list, item]
}
