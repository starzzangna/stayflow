import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
async function prepare(page: Page) {
  await page.goto('/')
  await page.getByRole('button', { name: '오션브리즈 제주 객실 보기' }).click()
  await page.getByRole('button', { name: '패밀리 스위트 예약하기' }).click()
  await page.getByRole('checkbox', { name: /일정과 금액/ }).check()
  return page.getByRole('button', { name: '모의 예약 확정' })
}
test('두 탭에서 마지막 객실을 동시에 요청해도 한 건만 확정하고 취소 시 재고 복원', async ({
  page,
  context,
}) => {
  const other = await context.newPage()
  const tabs = [page, other]
  const buttons = await Promise.all(tabs.map(prepare))
  await Promise.all(buttons.map((b) => b.click()))
  const states = await Promise.all(
    tabs.map(async (p) => {
      const message = p.getByText(/예약이 완료되었습니다|선택한 객실이 매진되었습니다/)
      await message.waitFor()
      return message.innerText()
    }),
  )
  expect(states.filter((x) => x.includes('완료'))).toHaveLength(1)
  expect(states.filter((x) => x.includes('매진'))).toHaveLength(1)
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: '예약 내역' }).click()
  const cancel = page.getByRole('button', { name: '예약 취소' })
  await expect(cancel).toHaveCount(1)
  await cancel.click()
  await page.getByRole('button', { name: '취소 확정' }).click()
  await expect(page.getByText('취소 완료')).toBeVisible()
  await prepare(other)
})
test('저장하지 못한 예약을 성공으로 표시하지 않고 재시도 허용', async ({ page }) => {
  await page.addInitScript(() => {
    const write = IDBObjectStore.prototype.put
    let first = true
    IDBObjectStore.prototype.put = function (value, key) {
      const result = write.call(this, value, key)
      if (first && key === 'orders') {
        first = false
        this.transaction.abort()
      }
      return result
    }
  })
  const submit = await prepare(page)
  await submit.click()
  await expect(page.getByRole('alert')).toContainText('저장소')
  await expect(page.getByText('예약이 완료되었습니다')).toHaveCount(0)
  await page.getByRole('button', { name: '다시 시도' }).click()
  await expect(page.getByText('예약이 완료되었습니다')).toBeVisible()
})
test('모바일 필터·객실 선택·예약 확인 대화상자의 레이블과 접근성 검사', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/')
  for (const name of ['필터', '오션브리즈 제주 객실 보기', '스탠다드 더블 예약하기']) {
    await page.getByRole('button', { name, exact: true }).press('Enter')
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: '닫기' })).toBeFocused()
    const { violations } = await new AxeBuilder({ page })
      .include('dialog[open]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    expect(violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary])).toEqual([])
    if (name === '필터') await page.keyboard.press('Escape')
  }
})
