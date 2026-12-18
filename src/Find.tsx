import { useId, useState } from 'react'
import { Button, Checkbox, Dialog, Select, TextField, Alert } from '@forma-ui/react'
import { MapPin, CalendarDays, UsersRound, Search, ChevronDown, RotateCcw } from 'lucide-react'
import { areas, perks, kinds, money } from './catalog'
import { type Query, defaults, short, toggle, add, today, datesValid, nights } from './search'

export function Find({ q, apply }: { q: Query; apply: (next: Query) => void }) {
  const [draft, set] = useState(q)
  const [part, open] = useState('')
  const [error, fail] = useState('')
  const fields = [
    { name: '여행지', value: areas[draft.area], icon: MapPin },
    { name: '체크인 · 체크아웃', value: `${short(draft.start)}  –  ${short(draft.end)}`, icon: CalendarDays },
    { name: '인원 및 객실', value: `성인 ${draft.adults}명 · 객실 ${draft.units}개`, icon: UsersRound },
  ]
  const [edit, change] = useState(q)
  const firstDay = today()
  const lastDay = add(firstDay, 365)
  const validStart = (day: string) => day.length === 10 && day >= firstDay && day <= lastDay
  const pending =
    q.area !== draft.area ||
    q.start !== draft.start ||
    q.end !== draft.end ||
    q.adults !== draft.adults ||
    q.units !== draft.units
  function accept() {
    if (!datesValid(edit.start, edit.end)) return fail('오늘부터 1년 안에 체크인하고 1~14박을 선택해 주세요.')
    if (edit.adults < edit.units || edit.adults > edit.units * 4)
      return fail('객실당 성인 1~4명을 선택해 주세요.')
    set(edit)
    open('')
  }
  return (
    <>
      <section className="hero" aria-label="제주 숙소 검색">
        <div className="wrap">
          <h1>제주에서 어디에 머물까요?</h1>
          <div className="find">
            {fields.map(({ name, value, icon: Icon }) => (
              <button
                key={name}
                className="field"
                aria-haspopup="dialog"
                onClick={() => {
                  open(name)
                  change(draft)
                  fail('')
                }}
                type="button"
              >
                <Icon />
                <span>
                  <small>{name} </small>
                  <strong>{value}</strong>
                </span>
                <ChevronDown size={16} />
              </button>
            ))}
            <Button
              onClick={() =>
                apply({
                  ...q,
                  area: draft.area,
                  start: draft.start,
                  end: draft.end,
                  units: draft.units,
                  adults: draft.adults,
                })
              }
            >
              <Search size={21} />
              숙소 검색
            </Button>
          </div>
        </div>
      </section>
      {pending && (
        <p role="status" className="wrap pending">
          변경한 조건은 ‘숙소 검색’을 누르면 적용됩니다.
        </p>
      )}
      <Dialog title={part} open={!!part} onOpenChange={() => open('')}>
        <div className="stack">
          {part === fields[0].name ? (
            <div className="places">
              {areas.map((area, i) => (
                <Button
                  key={area}
                  aria-pressed={edit.area === i}
                  variant={edit.area === i ? 'primary' : 'outline'}
                  onClick={() => {
                    set({ ...edit, area: i })
                    open('')
                  }}
                >
                  {area}
                </Button>
              ))}
            </div>
          ) : (
            <>
              {part === fields[1].name ? (
                <>
                  <TextField
                    label="체크인"
                    type="date"
                    min={firstDay}
                    max={lastDay}
                    value={edit.start}
                    onChange={(e) => {
                      const start = e.target.value
                      change({
                        ...edit,
                        start,
                        end: validStart(start) && start >= edit.end ? add(start, 1) : edit.end,
                      })
                      fail('')
                    }}
                  />
                  <TextField
                    label="체크아웃"
                    type="date"
                    min={validStart(edit.start) ? add(edit.start, 1) : firstDay}
                    max={validStart(edit.start) ? add(edit.start, 14) : undefined}
                    value={edit.end}
                    onChange={(e) => {
                      change({ ...edit, end: e.target.value })
                      fail('')
                    }}
                  />
                  <p>
                    {datesValid(edit.start, edit.end)
                      ? `${nights(edit)}박 예정`
                      : '최대 14박까지 선택 가능합니다.'}
                  </p>
                </>
              ) : (
                <>
                  <Select
                    label="성인"
                    value={edit.adults}
                    onChange={(e) => {
                      change({ ...edit, adults: +e.target.value })
                      fail('')
                    }}
                  >
                    {Array.from({ length: 8 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>
                        {i + 1}명
                      </option>
                    ))}
                  </Select>
                  <Select
                    label="객실"
                    hint="객실당 성인 1~4명 · 최대 2객실"
                    value={edit.units}
                    onChange={(e) => {
                      change({ ...edit, units: +e.target.value })
                      fail('')
                    }}
                  >
                    <option value="1">1개</option>
                    <option value="2">2개</option>
                  </Select>
                </>
              )}
              {error && <Alert tone="negative">{error}</Alert>}
              <Button onClick={accept}>적용</Button>
            </>
          )}
        </div>
      </Dialog>
    </>
  )
}

export const clearFilters = (q: Query) => ({ ...q, types: [], options: [], limit: defaults().limit })
export function Filters({ q, change }: { q: Query; change: (q: Query) => void }) {
  const budgetId = useId()
  return (
    <div className="filters">
      <div className="row">
        <strong>필터</strong>
        <button className="plain reset" onClick={() => change(clearFilters(q))} type="button">
          <RotateCcw size={15} />
          초기화
        </button>
      </div>
      <div>
        <label className="label" htmlFor={budgetId}>
          1박 요금 <small>객실 1개 기준</small>
        </label>
        <input
          id={budgetId}
          type="range"
          min={0}
          max={500000}
          step={10000}
          value={q.limit}
          aria-valuetext={q.limit === 500000 ? '제한 없음' : `${money(q.limit)} 이하`}
          onChange={(e) => change({ ...q, limit: +e.target.value })}
        />
        <div className="row">
          <span>0원</span>
          <span>{q.limit === 500000 ? '제한 없음' : `${money(q.limit)} 이하`}</span>
        </div>
      </div>
      {(['types', 'options'] as const).map((key) => (
        <fieldset key={key}>
          <legend>{key === 'types' ? '숙소 유형' : '혜택 및 편의시설'}</legend>
          {(key === 'types' ? kinds : perks).map((v) => (
            <Checkbox
              key={v}
              label={v}
              checked={q[key].includes(v)}
              onChange={() => change({ ...q, [key]: toggle(q[key], v) })}
            />
          ))}
        </fieldset>
      ))}
    </div>
  )
}
