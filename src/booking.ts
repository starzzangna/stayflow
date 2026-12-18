import { rooms, type Room } from './catalog.ts'
import { available, datesValid, quote, type Query, type Receipt } from './search.ts'
export const scenarios = {
  normal: '정상 예약',
  price: '가격 변경',
  stock: '객실 품절',
  offline: '저장 전 통신 오류',
  lost: '저장 후 응답 유실',
} as const
export type Scenario = keyof typeof scenarios
export type Attempt = {
  key: string
  room: Room
  q: Query
  presented: number
  scenario: Scenario
  retry: boolean
}
type Outcome =
  | { state: 'price'; total: number }
  | { state: 'stock' | 'offline' | 'lost' | 'invalid' | 'missing' }
  | { state: 'done'; receipt: Receipt }
export function decide(a: Attempt, history: Receipt[], now?: string): Outcome {
  const { key, room, q, scenario } = a
  const stored = history.find((x) => x.key === key)
  if (stored) return { state: 'done', receipt: stored }
  // 응답 유실 뒤 결과 조회는 읽기 전용입니다. 저장소가 비어도 새 예약을 생성하지 않습니다.
  if (scenario === 'lost' && a.retry) return { state: 'missing' }
  if (!datesValid(q.start, q.end, now) || q.units < 1 || q.units > 2 || q.adults < q.units)
    return { state: 'invalid' }
  if (scenario === 'stock' || !available(room, q, history)) return { state: 'stock' }
  const total = quote(room, q).total + (scenario === 'price' ? 15000 * q.units : 0)
  if (a.presented !== total) return { state: 'price', total }
  if (scenario === 'offline' && !a.retry) return { state: 'offline' }
  return {
    state: 'done',
    receipt: {
      key,
      id: `SF-${key.slice(0, 8).toUpperCase()}`,
      roomId: room.id,
      start: q.start,
      end: q.end,
      adults: q.adults,
      units: q.units,
      total,
      cancelled: false,
    },
  }
}
export function validateOrders(data: unknown): Receipt[] {
  if (
    !Array.isArray(data) ||
    data.some(
      (x) =>
        !x ||
        typeof x.id !== 'string' ||
        typeof x.key !== 'string' ||
        !Number.isInteger(x.adults) ||
        x.adults < x.units ||
        x.adults > 4 * x.units ||
        x.units < 1 ||
        x.units > 2 ||
        !rooms.some((r) => r.room.id === x.roomId) ||
        typeof x.start !== 'string' ||
        typeof x.end !== 'string' ||
        !datesValid(x.start, x.end, x.start) ||
        !Number.isInteger(x.total) ||
        x.total < 0 ||
        !Number.isInteger(x.units) ||
        typeof x.cancelled !== 'boolean',
    )
  )
    throw Error('예약 내역을 읽지 못했습니다.')
  return data
}
