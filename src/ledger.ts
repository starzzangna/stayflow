import { decide, validateOrders, type Attempt } from './booking'
import type { Receipt } from './search'

export const ledgerName = 'stayflow-v1-orders'

// 같은 저장소에 대한 읽기-검사-쓰기를 한 트랜잭션에서 처리합니다.
// 쓰기 요청 직후가 아닌 트랜잭션 완료 시점에만 결과를 화면에 전달합니다.
function transact<T>(
  mode: IDBTransactionMode,
  apply: (all: Receipt[], save: (next: Receipt[]) => void) => T,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(ledgerName, 1)
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('ledger')
      // 이전 로컬 데모에서 생성된 모의 예약은 최초 실행 때 한 번만 가져옵니다.
      const prior = localStorage.getItem(ledgerName)
      if (prior) store.put(validateOrders(JSON.parse(prior)), 'orders')
    }
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      try {
        const tx = db.transaction('ledger', mode)
        const store = tx.objectStore('ledger')
        const read = store.get('orders')
        let result: T
        let changed = false
        read.onsuccess = () => {
          try {
            result = apply(validateOrders(read.result ?? []), (next) => {
              store.put(next, 'orders')
              changed = true
            })
          } catch {
            tx.abort()
          }
        }
        tx.onabort = () => reject(tx.error ?? Error('예약 저장소 처리 실패'))
        tx.oncomplete = () => {
          resolve(result)
          if (changed && typeof BroadcastChannel !== 'undefined') {
            const channel = new BroadcastChannel(ledgerName)
            channel.postMessage('refresh')
            channel.close()
          }
        }
      } catch (error) {
        reject(error)
      } finally {
        db.close()
      }
    }
  })
}

export const readOrders = () => transact('readonly', (all) => all)

export function commit(a: Attempt, active: () => boolean) {
  const lookup = a.scenario === 'lost' && a.retry
  return transact(lookup ? 'readonly' : 'readwrite', (all, save) => {
    if (!active()) return null
    const result = decide(a, all)
    if (result.state === 'done' && !all.some((x) => x.key === a.key)) {
      save([result.receipt, ...all])
      if (a.scenario === 'lost') return { state: 'lost' } as const
    }
    return result
  })
}

export const cancel = (key: string) =>
  transact('readwrite', (all, save) => {
    save(all.map((b) => (b.key === key ? { ...b, cancelled: true } : b)))
  })
