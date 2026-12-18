import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  available,
  datesValid,
  defaults,
  encode,
  parse,
  quote,
  results,
  type Receipt,
} from '../src/search.ts'
import { commit, decide, readOrders, cancel, type Attempt } from '../src/booking.ts'
import { stays } from '../src/catalog.ts'
const [standard, twin, family] = stays[0].rooms
const now = '2026-12-18'
const q = defaults(now)
const a: Attempt = { q, room: standard, key: 'abc', scenario: 'normal', presented: 356000, retry: false }
const order: Receipt = { ...q, id: 'ABC', key: 'abc', roomId: standard.id, total: 356000, cancelled: false }
test('달력에서 연말·윤년·존재하지 않는 날짜와 14박 상한 구분', () => {
  assert.ok(datesValid('2026-12-31', '2027-01-14', now))
  assert.ok(datesValid('2028-02-29', '2028-03-01', '2028-01-01'))
  for (const d of ['2026-12-17', '2026-12-24', '2027-02-29', '2027-01-09', '2026-12-25'])
    assert.equal(datesValid(q.start, d, now), false)
})
test('잘못된 검색 주소는 유효한 기본값으로 복구', () => {
  assert.deepEqual(parse('?start=x&end=y&area=12&adults=0&units=9&limit=-1&types=임의&order=8', now), q)
})
test('복수 필터·목록형·최저 한도 URL 왕복', () => {
  const search = { ...q, types: ['호텔', '리조트'], options: ['무료 취소', '수영장'], list: true, limit: 0 }
  assert.deepEqual(parse(encode(search), now), search)
})
test('금·토 가산, 2실·추가 인원, 1실 평균을 구분', () => {
  assert.equal(quote(standard, q).total, 356000)
  assert.deepEqual(quote(twin, { ...q, adults: 5, units: 2 }), {
    base: 784000,
    weekend: 80000,
    extra: 30000,
    total: 894000,
    night: 223500,
  })
})
test('혜택 필터와 최대 인원 조건을 같은 객실이 만족해야 함', () => {
  const matches = results({ ...q, adults: 4, options: ['조식 포함', '오션뷰'] }, [])
  assert.ok(matches.length > 0)
  assert.equal(matches[0].room.id, family.id)
  assert.equal(results({ ...q, units: 2, adults: 8 }, []).length, 0)
})
test('체크아웃 당일 입실 및 서로 다른 날짜의 재고를 중복 차감하지 않음', () => {
  assert.ok(available(standard, q, [{ ...order, start: '2026-12-24', end: q.start, units: 3 }]))
  assert.ok(
    available(standard, q, [
      { ...order, end: '2026-12-26', units: 2 },
      { ...order, start: '2026-12-26', units: 2 },
    ]),
  )
  assert.equal(available(standard, q, [{ ...order, units: 3 }]), false)
})
test('가격이 다르면 동의 전 확정 금지, 재확인한 금액으로만 확정', () => {
  assert.deepEqual(decide({ ...a, scenario: 'price' }, [], now), { state: 'price', total: 371000 })
  assert.equal(decide({ ...a, scenario: 'price', presented: 371000 }, [], now).state, 'done')
})
test('조회 이후 다른 예약으로 재고가 소진되면 확정 거절', () => {
  assert.equal(decide(a, [{ ...order, key: 'other', units: 3 }], now).state, 'stock')
})
test('저장 후 응답이 사라져도 동일 요청 재처리 시 예약 한 건만 존재', () => {
  let value: string | null = null
  const storage = {
    getItem: () => value,
    setItem: (_: string, v: string) => {
      value = v
    },
  }
  const current = { ...a, q: defaults(), scenario: 'lost' as const }
  current.presented = quote(standard, current.q).total
  assert.equal(commit(current, storage).state, 'lost')
  const result = commit({ ...current, retry: true }, storage)
  assert.equal(result.state, 'done')
  assert.equal(readOrders(storage).length, 1)
  assert.equal(cancel(a.key, storage)[0].cancelled, true)
  assert.ok(available(standard, current.q, readOrders(storage)))
})
