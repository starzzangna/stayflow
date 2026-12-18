import { useEffect, useRef, useState } from 'react'
import { Button, Alert, Select, Checkbox, Badge } from '@forma-ui/react'
import { CheckCircle2 } from 'lucide-react'
import { cancel, commit, exclusive, scenarios, type Scenario } from './booking'
import { type Query, type Receipt, nights, quote } from './search'
import { type Room, type Stay, money, rooms } from './catalog'

export function Booking({
  stay,
  room,
  q,
  back,
  refresh,
  orders,
  soldOut,
}: {
  stay: Stay
  room: Room
  q: Query
  back: () => void
  refresh: () => void
  orders: () => void
  soldOut: () => void
}) {
  const [mode, setMode] = useState<Scenario>('normal')
  const [ok, agree] = useState(false)
  const [step, set] = useState<
    'ready' | 'busy' | 'price' | 'done' | 'stock' | 'offline' | 'invalid' | 'lost' | 'failed' | 'missing'
  >('ready')
  const amounts = quote(room, q)
  const [total, update] = useState(amounts.total)
  const [key] = useState(() => crypto.randomUUID())
  const [receipt, complete] = useState<Receipt>()
  const active = useRef(false)
  const lookup = useRef(false)
  const action = useRef<HTMLButtonElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const attempt = useRef(0)
  useEffect(
    () => () => {
      attempt.current++
    },
    [],
  )
  useEffect(() => {
    if (step === 'done') heading.current?.focus()
    else if (step !== 'ready' && step !== 'busy') action.current?.focus()
  }, [step])
  async function submit() {
    if (active.current || !ok) return
    active.current = true
    const ticket = ++attempt.current
    set('busy')
    await new Promise((resolve) => setTimeout(resolve, 430))
    try {
      if (ticket !== attempt.current) return
      const result = await exclusive(() =>
        ticket === attempt.current
          ? commit({
              room,
              q,
              key,
              presented: total,
              scenario: mode,
              retry: step === 'offline' || lookup.current,
            })
          : null,
      )
      if (!result) return
      if (result.state === 'lost') lookup.current = true
      if (result.state === 'price') update(result.total)
      if (result.state === 'done') complete(result.receipt)
      if (result.state === 'stock') soldOut()
      set(result.state)
      if (
        result.state === 'done' ||
        result.state === 'lost' ||
        result.state === 'missing' ||
        result.state === 'stock'
      )
        refresh()
    } catch {
      set('failed')
    } finally {
      active.current = false
    }
  }
  if (receipt)
    return (
      <div className="stack success">
        <CheckCircle2 size={48} />
        <h3 ref={heading} tabIndex={-1}>
          {receipt.cancelled ? '취소된 예약입니다' : '예약이 완료되었습니다'}
        </h3>
        <p>
          {stay.name} · {room.title}
        </p>
        <p>
          {q.start} ~ {q.end} · {money(receipt.total)}
        </p>
        <strong>예약 번호 {receipt.id}</strong>
        <p>이 브라우저에만 저장된 모의 예약입니다.</p>
        <Button onClick={orders}>예약 내역 보기</Button>
      </div>
    )
  return (
    <div className="stack">
      <div>
        <h3>{stay.name}</h3>
        <p>
          {room.title} · 성인 {q.adults}명 · 객실 {q.units}개
        </p>
        <p>
          {q.start} ~ {q.end} ({nights(q)}박)
        </p>
      </div>
      <div className="bill">
        <p>
          {room.features.includes('무료 취소') ? '무료 취소 가능' : '환불 불가 상품'} ·{' '}
          {room.features.includes('조식 포함') ? '조식 포함' : '조식 별도'}
        </p>
        <div className="row">
          <span>
            {money(room.price)} × {nights(q)}박 × {q.units}실
          </span>
          {money(amounts.base)}
        </div>
        {amounts.weekend > 0 && (
          <div className="row">
            금·토 추가 요금 <span>{money(amounts.weekend)}</span>
          </div>
        )}
        {amounts.extra > 0 && (
          <div className="row">
            추가 인원 <span>{money(amounts.extra)}</span>
          </div>
        )}
        {total !== amounts.total && (
          <div className="row">
            재확인 시 인상분 <span>+{money(total - amounts.total)}</span>
          </div>
        )}
        <strong className="row">
          총액 (세금 포함) <b>{money(total)}</b>
        </strong>
      </div>
      <Select
        label="예약 시나리오"
        hint="모의 예약입니다. 실제 결제는 진행되지 않습니다."
        value={mode}
        disabled={step !== 'ready'}
        onChange={(e) => setMode(e.target.value as Scenario)}
      >
        {Object.entries(scenarios).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </Select>
      <Checkbox
        label="일정과 금액을 확인했습니다."
        checked={ok}
        disabled={step !== 'ready'}
        onChange={(e) => agree(e.target.checked)}
      />
      {step === 'price' && (
        <Alert tone="warning">
          요금이 {money(amounts.total)}에서 {money(total)}으로 변경됐습니다. 변경된 금액에 동의해야
          예약됩니다.
        </Alert>
      )}
      {step === 'offline' && (
        <Alert tone="negative">전송에 실패했습니다. 선택한 객실과 요금은 유지됩니다.</Alert>
      )}
      {step === 'failed' && (
        <Alert tone="negative">
          저장소를 확인할 수 없습니다. 브라우저의 사이트 저장 권한을 확인해 주세요.
        </Alert>
      )}
      {step === 'lost' && (
        <Alert tone="warning">예약 응답을 받지 못했습니다. 동일한 요청 번호로 결과를 확인하세요.</Alert>
      )}
      {step === 'missing' && (
        <Alert tone="warning">
          이 요청 번호의 예약을 찾지 못했습니다. 새 예약은 생성하지 않았습니다. 예약 내역을 확인해 주세요.
        </Alert>
      )}
      {step === 'missing' ? (
        <Button ref={action} onClick={orders}>
          예약 내역 보기
        </Button>
      ) : step === 'stock' || step === 'invalid' ? (
        <>
          <Alert tone="negative">
            {step === 'stock'
              ? '선택한 객실이 매진되었습니다. 다른 객실을 선택해 주세요.'
              : '예약할 수 없는 날짜입니다. 검색 일정을 변경해 주세요.'}
          </Alert>
          <Button ref={action} onClick={back}>
            객실 다시 선택
          </Button>
        </>
      ) : (
        <Button ref={action} disabled={!ok} loading={step === 'busy'} onClick={submit}>
          {step === 'busy'
            ? '예약 확인 중'
            : step === 'price'
              ? '변경된 금액으로 예약'
              : step === 'lost'
                ? '예약 결과 확인'
                : step === 'offline' || step === 'failed'
                  ? '다시 시도'
                  : '모의 예약 확정'}
        </Button>
      )}
      {(step === 'ready' || step === 'price' || step === 'offline' || step === 'failed') && (
        <Button variant="outline" onClick={back}>
          객실 선택으로 돌아가기
        </Button>
      )}
    </div>
  )
}

export function Orders({
  history,
  refresh,
  close,
}: {
  history: Receipt[]
  refresh: () => void
  close: () => void
}) {
  const [pending, ask] = useState('')
  const [failed, error] = useState(false)
  async function remove(key: string) {
    try {
      await exclusive(() => cancel(key))
      ask('')
      refresh()
      error(false)
    } catch {
      error(true)
    }
  }
  if (!history.length)
    return (
      <div className="stack">
        <p>아직 예약한 숙소가 없습니다.</p>
        <Button onClick={close}>숙소 둘러보기</Button>
      </div>
    )
  return (
    <div className="stack">
      <p>이 기기에 저장한 모의 예약입니다. 실제 결제나 위약금은 없습니다.</p>
      {history.map((b) => {
        const target = rooms.find((r) => r.room.id === b.roomId)
        return (
          <section key={b.key} className="bill">
            <div className="row">
              <strong>{b.id}</strong>
              <Badge tone={b.cancelled ? 'warning' : 'positive'}>
                {b.cancelled ? '취소 완료' : '예약 완료'}
              </Badge>
            </div>
            <h3>
              {target?.stay.name} · {target?.room.title}
            </h3>
            <p>
              {b.start} ~ {b.end}
            </p>
            <p>
              성인 {b.adults}명 · 객실 {b.units}개 · {money(b.total)}
            </p>
            {!b.cancelled &&
              (pending === b.key ? (
                <>
                  <p>이 예약을 취소하시겠어요?</p>
                  <div className="row">
                    <Button variant="outline" onClick={() => ask('')}>
                      유지
                    </Button>
                    <Button variant="danger" onClick={() => remove(b.key)}>
                      취소 확정
                    </Button>
                  </div>
                </>
              ) : (
                <Button variant="outline" onClick={() => ask(b.key)}>
                  예약 취소
                </Button>
              ))}
          </section>
        )
      })}
      {failed && <Alert tone="negative">예약을 취소하지 못했습니다. 다시 시도해 주세요.</Alert>}
    </div>
  )
}
