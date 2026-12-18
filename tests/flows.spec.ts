import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

async function storedCount(p: Page, clear = false) {
  return p.evaluate(
    (remove) =>
      new Promise<number>((resolve, reject) => {
        const req = indexedDB.open('stayflow-v1-orders')
        req.onerror = () => reject(req.error)
        req.onsuccess = () => {
          const db = req.result
          const tx = db.transaction('ledger', remove ? 'readwrite' : 'readonly')
          const store = tx.objectStore('ledger')
          if (remove) store.clear()
          const result = store.get('orders')
          tx.oncomplete = () => resolve(result.result?.length ?? 0)
          tx.onabort = () => reject(tx.error)
          db.close()
        }
      }),
    clear,
  )
}
const start = async (p: Page) => {
  await p.goto('/')
  await expect(p.getByRole('article')).toHaveCount(12)
  await p.evaluate(() => document.fonts.ready)
}
const button = (p: Page, name: string | RegExp) =>
  p.getByRole('button', { name, exact: typeof name === 'string' })
async function scan(page: Page, dialog = false) {
  const axe = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
  if (dialog) axe.include('dialog[open]')
  const { violations } = await axe.analyze()
  expect(violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([])
}
async function fits(page: Page) {
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth <= innerWidth &&
        Array.from(document.querySelectorAll('dialog[open]')).every(
          (el) => el.scrollWidth <= el.clientWidth + 1,
        ),
    ),
  ).toBe(true)
}
async function book(p: Page, mode: string) {
  await start(p)
  await button(p, '오션브리즈 제주 객실 보기').press('Enter')
  await button(p, '스탠다드 더블 예약하기').click()
  await p.getByRole('combobox', { name: '예약 시나리오' }).selectOption(mode)
  const submit = button(p, '모의 예약 확정')
  await expect(submit).toBeDisabled()
  await p.getByRole('checkbox', { name: /일정과 금액/ }).press('Space')
  await submit.press('Enter')
}
for (const width of [320, 390, 768, 1440]) {
  test(`너비 ${width}px의 검색·표시 모드·필터·새로고침과 초점 복원`, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 800 })
    await start(p)
    await fits(p)
    if (width === 390 || width === 1440) await scan(p)
    const area = button(p, /여행지 제주 전체/)
    await area.press('Enter')
    await expect(button(p, '닫기')).toBeFocused()
    await p.keyboard.press('Escape')
    await expect(area).toBeFocused()
    await area.click()
    await button(p, '서귀포·중문').click()
    await button(p, '숙소 검색').click()
    await expect(p.getByRole('article')).toHaveCount(3)
    if (width <= 850) await button(p, '필터').click()
    await p.getByRole('checkbox', { name: '호텔', exact: true }).check()
    if (width <= 850) await button(p, '필터 적용').click()
    await button(p, '목록 보기').click()
    await p.reload()
    await expect(p.getByRole('article')).toHaveCount(2)
    await expect(button(p, '목록 보기')).toHaveAttribute('aria-pressed', 'true')
    await fits(p)
  })
}
test('잘못된 일정을 거부하고 날짜를 수정한 뒤 인원 변경', async ({ page: p }) => {
  await start(p)
  await button(p, /체크인/).click()
  const checkIn = await p.getByLabel('체크인', { exact: true }).inputValue()
  const checkOut = p.getByLabel('체크아웃', { exact: true })
  const end = await checkOut.inputValue()
  await checkOut.fill(checkIn)
  await button(p, '적용').click()
  await expect(p.getByRole('alert')).toBeVisible()
  await checkOut.fill(end)
  await button(p, '적용').click()
  await button(p, /인원 및 객실/).click()
  await p.getByLabel('성인', { exact: true }).selectOption('4')
  await button(p, '적용').click()
  await button(p, '숙소 검색').click()
  await expect(p.getByRole('article').first()).toContainText('패밀리 스위트')
  await expect(p).toHaveURL(/adults=4/)
  await p.goBack()
  await expect(p.getByRole('article').first()).toContainText('스탠다드 더블')
})
test('찜 지속, 정렬과 빈 결과 초기화', async ({ page: p }) => {
  await start(p)
  await p.getByLabel('숙소 정렬').selectOption('1')
  await expect(p.getByRole('article').first()).toContainText('메종 드 연동')
  await button(p, '오션브리즈 제주 찜').click()
  await p.reload()
  await button(p, /찜한 숙소/).click()
  await expect(p.getByRole('article')).toHaveCount(1)
  await p.getByRole('slider').press('Home')
  await expect(p.getByRole('article')).toHaveCount(0)
  await button(p, '전체 숙소 보기').click()
  await expect(p.getByRole('article')).toHaveCount(12)
})
test('키보드로 두 객실을 담고 바로 비교한 뒤 원래 위치로 복귀', async ({ page: p }) => {
  await p.setViewportSize({ width: 390, height: 844 })
  await start(p)
  const picks = p.getByRole('checkbox', { name: /비교 담기/ })
  await picks.nth(0).press('Space')
  await picks.nth(1).press('Space')
  await p.keyboard.press('Tab')
  const shortcut = button(p, '선택한 객실 비교표 열기').nth(1)
  await expect(shortcut).toBeFocused()
  await expect(shortcut).toBeInViewport()
  await p.keyboard.press('Enter')
  await expect(button(p, '닫기')).toBeFocused()
  await expect(p.getByRole('columnheader')).toHaveCount(3)
  await p.keyboard.press('Escape')
  await expect(shortcut).toBeFocused()
})
test('세 객실 비교 한도와 제외, 비교표에서 예약으로 이동', async ({ page: p }) => {
  await p.setViewportSize({ width: 320, height: 730 })
  await start(p)
  const picks = p.getByRole('checkbox', { name: /비교 담기/ })
  for (let i = 0; i < 3; i++) await picks.nth(i).check()
  await expect(picks.nth(3)).toBeDisabled()
  await button(p, '객실 비교').click()
  await fits(p)
  await scan(p, true)
  await expect(p.getByRole('columnheader')).toHaveCount(4)
  await button(p, /비교 제외/)
    .first()
    .click()
  await expect(p.getByRole('columnheader')).toHaveCount(3)
  await button(p, /스탠다드 더블 예약/)
    .first()
    .click()
  await expect(p.getByRole('dialog')).toContainText('스테이 온유')
})
for (const mode of ['normal', 'offline', 'price', 'lost']) {
  test(`예약 확정·복구·취소 ${mode}`, async ({ page: p }) => {
    await p.setViewportSize({ width: 390, height: 844 })
    await book(p, mode)
    if (mode !== 'normal') {
      const action = button(
        p,
        mode === 'price' ? '변경된 금액으로 예약' : mode === 'offline' ? '다시 시도' : '예약 결과 확인',
      )
      await expect(action).toBeFocused()
      await fits(p)
      if (mode === 'price') {
        await expect(p.getByRole('dialog')).toContainText('15,000원')
        await scan(p, true)
      }
      if (mode === 'lost') expect(await storedCount(p)).toBe(1)
      await action.press('Enter')
    }
    await expect(p.getByRole('heading', { name: '예약이 완료되었습니다' })).toBeFocused()
    await button(p, '예약 내역 보기').click()
    await expect(button(p, '예약 취소')).toHaveCount(1)
    await p.reload()
    await button(p, '예약 내역').click()
    await button(p, '예약 취소').click()
    await button(p, '취소 확정').click()
    await expect(p.getByRole('dialog')).toContainText('취소 완료')
  })
}
test('응답 유실 뒤 기록이 사라져도 결과 확인이 예약을 새로 만들지 않음', async ({ page: p }) => {
  await book(p, 'lost')
  const lookup = button(p, '예약 결과 확인')
  await expect(lookup).toBeFocused()
  await storedCount(p, true)
  await lookup.press('Enter')
  await expect(p.getByRole('dialog').getByRole('status')).toContainText('새 예약은 생성하지 않았습니다')
  await expect(button(p, '예약 내역 보기')).toBeFocused()
  expect(await storedCount(p)).toBe(0)
})
test('품절 안내 후 대체 객실 선택', async ({ page: p }) => {
  await book(p, 'stock')
  await button(p, '객실 다시 선택').click()
  await expect(button(p, '스탠다드 더블 매진')).toBeDisabled()
  await button(p, '디럭스 트윈 예약하기').click()
  await expect(p.getByRole('dialog')).toContainText('디럭스 트윈')
})
test('저장소 읽기 실패 후 재시도', async ({ page: p }) => {
  await p.addInitScript(() => {
    const read = IDBObjectStore.prototype.get
    let fail = true
    IDBObjectStore.prototype.get = function (key) {
      const result = read.call(this, key)
      if (key === 'orders' && fail) {
        fail = false
        this.transaction.abort()
      }
      return result
    }
  })
  await p.goto('/')
  await expect(p.getByRole('alert')).toBeVisible()
  await button(p, '다시 시도').click()
  await expect(p.getByRole('article')).toHaveCount(12)
})
test('확정 중 Esc 취소 시 요청 무시', async ({ page: p }) => {
  await p.clock.install()
  await book(p, 'normal')
  await p.keyboard.press('Escape')
  await p.clock.fastForward(1200)
  await button(p, '예약 내역').click()
  await expect(p.getByRole('dialog')).toContainText('아직 예약한 숙소가 없습니다')
})
