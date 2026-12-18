import { Button, Checkbox } from '@forma-ui/react'
import { BedDouble } from 'lucide-react'
import { picture, rooms, money, type Stay, type Room } from './catalog'
import { type Receipt, type Query, available, nights, quote } from './search'

type RoomProps = {
  room: Room
  stay: Stay
  history: Receipt[]
  q: Query
  choice: string[]
  compare: (id: string) => void
  reserve: (id: string) => void
  sold: string
}
export function RoomList({ stay, room, q, history, choice, compare, reserve, sold }: RoomProps) {
  return (
    <div className="stack">
      <div className="summary">
        <img src={picture(stay.image)} alt="" />
        <div>
          <strong>
            {stay.kind} · 제주 {stay.town} · ★ {stay.score}
          </strong>
          <p>{stay.description}</p>
        </div>
      </div>
      <div>
        <h3>객실 선택</h3>
        <p>
          {q.start} ~ {q.end} · 성인 {q.adults}명 · 객실 {q.units}개
        </p>
        <small>금·토 1박당 2만원, 객실당 2명 초과 시 1명당 1박 1만 5천원 추가</small>
      </div>
      {stay.rooms.map((r) => {
        const capacity = r.capacity * q.units < q.adults
        const ready = available(r, q, history) && sold !== r.id
        const price = quote(r, q)
        return (
          <section className="room" key={r.id}>
            <img src={picture(r.photo)} alt={`${r.title} 예시`} />
            <div>
              <h3>
                {r.title} {r.id === room.id && ready && <span className="match">검색한 요금</span>}
              </h3>
              <p>
                {r.size}㎡ · {r.beds} · 최대 {r.capacity}인
              </p>
              <p>
                {r.features.join(' · ')}
                {!r.features.includes('무료 취소') && ' · 환불 불가'}
              </p>
              <div className="row">
                <strong>
                  {nights(q)}박 총 {money(price.total)}
                </strong>
                <Button
                  aria-label={r.title + (ready ? ' 예약하기' : capacity ? ' 정원 초과' : ' 매진')}
                  disabled={!ready}
                  onClick={() => reserve(r.id)}
                >
                  {ready ? '예약하기' : capacity ? '정원 초과' : '매진'}
                </Button>
              </div>
              {ready && (
                <Checkbox
                  label={`${r.title} 비교`}
                  checked={choice.includes(r.id)}
                  disabled={choice.length >= 3 && !choice.includes(r.id)}
                  onChange={() => compare(r.id)}
                />
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
export function Compare({
  q,
  choice,
  compare,
  reserve,
  history,
}: {
  q: Query
  choice: string[]
  compare: (id: string) => void
  reserve: (id: string) => void
  history: Receipt[]
}) {
  const rows = choice.map((id) => rooms.find((r) => r.room.id === id)).filter((r) => !!r)
  const info: [string, (r: Room) => string][] = [
    ['크기', (r) => `${r.size}㎡`],
    ['침대', (r) => r.beds],
    ['정원', (r) => `최대 ${r.capacity}명`],
    ['조식', (r) => (r.features.includes('조식 포함') ? '포함' : '별도')],
    ['취소', (r) => (r.features.includes('무료 취소') ? '무료 취소' : '환불 불가')],
    ['1박 평균', (r) => money(quote(r, q).night)],
    ['총액', (r) => money(quote(r, q).total)],
  ]
  return (
    <div className="stack">
      <p>
        {q.start} ~ {q.end} · 성인 {q.adults}명 · 객실 {q.units}개 · 세금 포함
      </p>
      <table>
        <caption className="fu-sr">선택한 객실 요금과 조건</caption>
        <thead>
          <tr>
            <th scope="col">조건</th>
            {rows.map(({ stay, room }) => (
              <th key={room.id} scope="col">
                <img src={picture(room.photo)} alt="" />
                {stay.name}
                <br />
                {room.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {info.map(([label, read]) => (
            <tr key={label}>
              <th scope="row">{label}</th>
              {rows.map(({ room }) => (
                <td key={room.id}>{read(room)}</td>
              ))}
            </tr>
          ))}
          <tr>
            <th scope="row">선택</th>
            {rows.map(({ stay, room }) => (
              <td key={room.id}>
                <Button
                  aria-label={`${stay.name} ${room.title} ${available(room, q, history) ? '예약' : '매진'}`}
                  disabled={!available(room, q, history)}
                  onClick={() => reserve(room.id)}
                >
                  {available(room, q, history) ? '예약' : '매진'}
                </Button>
                <button
                  type="button"
                  className="plain remove"
                  onClick={() => compare(room.id)}
                  aria-label={`${stay.name} ${room.title} 비교 제외`}
                >
                  제외
                </button>
              </td>
            ))}
          </tr>
        </tbody>
      </table>
    </div>
  )
}
export function Selection({
  choice,
  open,
  clear,
}: {
  choice: string[]
  open: () => void
  clear: () => void
}) {
  return (
    <div className="comparison row">
      <span>
        <BedDouble size={19} />
        객실 {choice.length}/3
      </span>
      <button type="button" onClick={clear} className="plain">
        비우기
      </button>
      <Button onClick={open} disabled={choice.length < 2}>
        객실 비교
      </Button>
    </div>
  )
}
