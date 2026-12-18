import { StrictMode, useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import { Button, Dialog, Alert, Skeleton, Checkbox } from '@forma-ui/react'
import {
  BedDouble,
  Heart,
  CalendarCheck,
  Star,
  LayoutGrid,
  List,
  SlidersHorizontal,
  ChevronDown,
  MapPin,
  ArrowUpDown,
  SearchX,
  ArrowRight,
} from 'lucide-react'
import { areas, stays, rooms, money, picture } from './catalog'
import { type Query, type Receipt, defaults, parse, encode, results, toggle, nights } from './search'
import { readOrders, ledgerName } from './ledger'
import { Find, Filters } from './Find'
import { Booking, Orders } from './Checkout'
import { RoomList, Compare, Selection } from './Rooms'
import './styles.css'

type Panel = 'filters' | 'room' | 'compare' | 'orders' | 'booking' | ''
function favorites(): string[] {
  try {
    const stored = JSON.parse(localStorage.getItem('stayflow-likes') ?? '[]')
    return stays.map((s) => s.id).filter((id) => Array.isArray(stored) && stored.includes(id))
  } catch {
    return []
  }
}
function App() {
  const [q, set] = useState(() => parse(location.search))
  const [panel, open] = useState<Panel>('')
  const [searchKey, resetDraft] = useState(0)
  const [likes, save] = useState(favorites)
  const [storageWarning, warn] = useState(false)
  const [saved, showSaved] = useState(false)
  const [filter, edit] = useState(q)
  const [orders, load] = useState<Receipt[]>([])
  const [status, mark] = useState<'loading' | 'ok' | 'error'>('loading')
  const [revision, reload] = useState(0)
  const [choice, choose] = useState<string[]>([])
  const [selected, select] = useState(rooms[0])
  const [sold, block] = useState('')
  const title = useRef<HTMLHeadingElement>(null)
  const lastPanel = useRef<Panel>('')
  const refresh = () => reload((n) => n + 1)

  function reset() {
    resetDraft((k) => k + 1)
    choose([])
    open('')
    block('')
    showSaved(false)
  }
  function update(next: Query, replace = false) {
    if (!replace) history.pushState(null, '', encode(next))
    else history.replaceState(null, '', encode(next))
    set(next)
  }
  useEffect(() => {
    function navigate() {
      set(parse(location.search))
      reset()
    }
    function sync() {
      save(favorites())
      refresh()
    }
    window.addEventListener('popstate', navigate)
    window.addEventListener('storage', sync)
    const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel(ledgerName) : null
    if (channel) channel.onmessage = refresh
    return () => {
      channel?.close()
      window.removeEventListener('popstate', navigate)
      window.removeEventListener('storage', sync)
    }
  }, [])
  useEffect(() => {
    let active = true
    const timer = setTimeout(async () => {
      try {
        const orders = await readOrders()
        if (!active) return
        load(orders)
        mark('ok')
      } catch {
        if (active) mark('error')
      }
    }, 100)
    return () => {
      active = false
      clearTimeout(timer)
    }
  }, [revision])
  useEffect(() => {
    // 원래 버튼이 사라진 경우(예: 마지막 객실 예약)에는 결과 제목으로 돌아갑니다.
    if (!panel && lastPanel.current && document.activeElement === document.body) title.current?.focus()
    lastPanel.current = panel
    if (panel) {
      const dialog = document.querySelector<HTMLDialogElement>('[data-panel] dialog')
      dialog?.scrollTo(0, 0)
      dialog?.querySelector('button')?.focus({ preventScroll: true })
    }
  }, [panel])
  function like(id: string) {
    const next = toggle(likes, id)
    save(next)
    try {
      localStorage.setItem('stayflow-likes', JSON.stringify(next))
      warn(false)
    } catch {
      warn(true)
    }
  }
  function compare(id: string) {
    if (!choice.includes(id) && choice.length >= 3) return
    const next = toggle(choice, id)
    choose(next)
    if (panel === 'compare' && next.length === 0) open('')
  }
  function reserve(id: string) {
    const target = rooms.find((x) => x.room.id === id)
    if (target) {
      select(target)
      open('booking')
    }
  }
  function close() {
    open('')
    block('')
  }
  const found = results(q, orders).filter(({ stay }) => !saved || likes.includes(stay.id))
  const count = q.options.length + q.types.length + Number(q.limit < 500000)
  const filterProps = { q, change: (next: Query) => update(next, true) }
  const selection =
    choice.length > 0 ? (
      <Selection choice={choice} open={() => open('compare')} clear={() => choose([])} />
    ) : null
  const titles = {
    filters: '검색 필터',
    room: selected.stay.name,
    compare: '객실 비교',
    orders: '예약 내역',
    booking: '예약 확인',
    '': '',
  }
  const heading = saved ? '찜한 숙소' : q.area ? `${areas[q.area]} 숙소` : '제주 숙소'
  return (
    <>
      <a href="#results" className="skip">
        검색 결과로 건너뛰기
      </a>
      <header>
        <div className="wrap row">
          <a className="brand" href="./">
            <img src="./mark.svg" alt="" />
            StayFlow
          </a>
          <nav aria-label="주 메뉴">
            <button type="button" aria-pressed={!saved} onClick={() => showSaved(false)}>
              <BedDouble />
              숙소 찾기
            </button>
            <button
              type="button"
              aria-pressed={saved}
              onClick={() => {
                showSaved(true)
              }}
            >
              <Heart />
              찜한 숙소{likes.length > 0 && <b>{likes.length}</b>}
            </button>
            <button
              type="button"
              onClick={() => {
                refresh()
                open('orders')
              }}
            >
              <CalendarCheck />
              예약 내역
            </button>
          </nav>
        </div>
      </header>
      <main>
        <Find
          key={[searchKey, q.area, q.start, q.end, q.units, q.adults].join('/')}
          q={q}
          apply={(next) => {
            reset()
            update(next)
            mark('loading')
            refresh()
            title.current?.focus({ preventScroll: true })
            if (innerWidth < 850) title.current?.scrollIntoView()
          }}
        />
        <div className="wrap layout">
          <aside aria-label="검색 필터">
            <Filters {...filterProps} />
          </aside>
          <section className="results" aria-labelledby="results">
            <div className="toolbar">
              <h2 id="results" ref={title} tabIndex={-1}>
                {heading} <span aria-live="polite">{status === 'ok' ? `${found.length}곳` : ''}</span>
              </h2>
              <div className="tools">
                <button
                  type="button"
                  className="mobile-filter"
                  onClick={() => {
                    edit(q)
                    open('filters')
                  }}
                >
                  <SlidersHorizontal size={16} />
                  필터{count > 0 ? ` ${count}` : ''}
                </button>
                <label className="sort">
                  <ArrowUpDown size={15} />
                  <select
                    aria-label="숙소 정렬"
                    value={q.order}
                    onChange={(e) => update({ ...q, order: +e.target.value })}
                  >
                    {['추천순', '낮은 가격순', '높은 가격순', '평점순'].map((v, i) => (
                      <option key={v} value={i}>
                        {v}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </label>
                <div className="view">
                  <button
                    type="button"
                    aria-pressed={!q.list}
                    aria-label="격자 보기"
                    onClick={() => update({ ...q, list: false }, true)}
                  >
                    <LayoutGrid />
                  </button>
                  <button
                    type="button"
                    aria-pressed={q.list}
                    aria-label="목록 보기"
                    onClick={() => update({ ...q, list: true }, true)}
                  >
                    <List />
                  </button>
                </div>
              </div>
            </div>
            {storageWarning && (
              <Alert tone="warning">찜은 이번 화면에서만 유지됩니다. 사이트 저장 권한을 확인하세요.</Alert>
            )}
            {saved && <p className="hint">현재 검색 조건에 맞는 찜한 숙소입니다.</p>}
            {status === 'loading' ? (
              <Skeleton label="예약 가능한 객실 조회 중" />
            ) : status === 'error' ? (
              <div className="stack">
                <Alert tone="negative">예약 정보를 읽지 못했습니다. 사이트 저장 권한을 확인해 주세요.</Alert>
                <Button onClick={refresh}>다시 시도</Button>
              </div>
            ) : found.length === 0 ? (
              <div className="empty">
                <SearchX />
                <h3>
                  {saved && !likes.length ? '아직 찜한 숙소가 없습니다' : '검색 조건에 맞는 숙소가 없습니다'}
                </h3>
                <p>
                  {saved && !likes.length
                    ? '하트 버튼으로 숙소를 저장해 보세요.'
                    : '지역이나 인원, 요금 범위를 변경해 보세요.'}
                </p>
                <Button
                  onClick={() => {
                    reset()
                    update(defaults())
                    title.current?.focus()
                  }}
                >
                  전체 숙소 보기
                </Button>
              </div>
            ) : (
              <div className={q.list ? 'cards listing' : 'cards'}>
                {found.map(({ stay, room, price }, i) => (
                  <article key={stay.id}>
                    <div className="photo">
                      <img
                        src={picture(stay.image)}
                        srcSet={`./images/${stay.image}-480.webp 480w, ${picture(stay.image)} 950w`}
                        sizes={
                          q.list
                            ? '(max-width: 630px) 32vw, (max-width: 850px) 37vw, 420px'
                            : '(max-width: 630px) 91vw, (max-width: 850px) 45vw, 340px'
                        }
                        alt=""
                        loading={i < 3 ? 'eager' : 'lazy'}
                      />
                      <button
                        type="button"
                        aria-pressed={likes.includes(stay.id)}
                        aria-label={`${stay.name} 찜`}
                        onClick={() => like(stay.id)}
                      >
                        <Heart />
                      </button>
                    </div>
                    <div className="body">
                      <div className="row meta">
                        <span>
                          <MapPin aria-hidden="true" size={14} />
                          {stay.town} · {stay.kind}
                        </span>
                        <span className="score">
                          <Star size={15} />
                          <b>{stay.score.toFixed(1)}</b> ({stay.reviews})
                        </span>
                      </div>
                      <h3>
                        <button
                          type="button"
                          onClick={() => {
                            select({ stay, room })
                            open('room')
                          }}
                        >
                          {stay.name}
                          <ArrowRight size={17} />
                        </button>
                      </h3>
                      <div className="tags">
                        {room.features.slice(0, 3).map((v) => (
                          <span key={v}>{v}</span>
                        ))}
                      </div>
                      <div className="price">
                        <strong>{money(price.night)}</strong> / 1박 · 1실
                        <small>
                          {room.title} · {nights(q)}박 총 {money(price.total)}
                          {q.units > 1 ? ' (2실)' : ''}
                        </small>
                      </div>
                      <div className="card-action">
                        <Checkbox
                          label="비교 담기"
                          aria-label={`${stay.name} ${room.title} 비교 담기`}
                          checked={choice.includes(room.id)}
                          disabled={choice.length >= 3 && !choice.includes(room.id)}
                          onChange={() => compare(room.id)}
                        />
                        {choice.length >= 2 && choice.includes(room.id) && (
                          <button type="button" className="skip" onClick={() => open('compare')}>
                            선택한 객실 비교표 열기
                          </button>
                        )}
                        <button
                          type="button"
                          className="plain"
                          aria-label={`${stay.name} 객실 보기`}
                          onClick={() => {
                            select({ stay, room })
                            open('room')
                          }}
                        >
                          객실 보기 <ArrowRight size={16} />
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      </main>
      <p className="wrap note">
        표시 요금은 세금이 포함된 객실 1개당 1박 평균입니다. 비교 담기는 검색 조건에 맞는 최저가 객실을
        담습니다.
      </p>
      <footer className="wrap">
        StayFlow · 제주 여행 예약 데모
        <br />
        숙소와 요금은 가상 데이터이며 사진은 예시입니다. 실제 예약이나 결제는 이루어지지 않습니다.
      </footer>
      {selection && <div className="dock">{selection}</div>}
      <div data-panel={panel}>
        <Dialog title={titles[panel]} open={!!panel} onOpenChange={close}>
          {panel === 'filters' && (
            <div className="stack">
              <Filters q={filter} change={edit} />
              <Button
                onClick={() => {
                  update(filter)
                  close()
                }}
              >
                필터 적용
              </Button>
            </div>
          )}
          {panel === 'room' && (
            <>
              <RoomList
                {...selected}
                history={orders}
                q={q}
                choice={choice}
                compare={compare}
                reserve={reserve}
                sold={sold}
              />
              {selection}
            </>
          )}
          {panel === 'compare' && (
            <Compare q={q} history={orders} choice={choice} compare={compare} reserve={reserve} />
          )}
          {panel === 'booking' && (
            <Booking
              {...selected}
              q={q}
              refresh={refresh}
              soldOut={() => {
                block(selected.room.id)
                choose((prev) => prev.filter((id) => id !== selected.room.id))
              }}
              orders={() => {
                choose([])
                open('orders')
              }}
              back={() => open('room')}
            />
          )}
          {panel === 'orders' &&
            (status === 'error' ? (
              <Alert tone="negative">내역을 읽을 수 없습니다.</Alert>
            ) : (
              <Orders history={orders} close={close} refresh={refresh} />
            ))}
        </Dialog>
      </div>
    </>
  )
}
const root = document.getElementById('root')
if (root)
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
