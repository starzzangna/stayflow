import { statSync } from 'node:fs'
import { test, expect } from '@playwright/test'

// 새 브라우저 컨텍스트에서 첫 진입 시 실제 선택된 이미지 응답의 본문 크기를 합산합니다.
for (const [width, height, budget] of [
  [390, 844, 210000],
  [1440, 900, 660000],
]) {
  test(`초기 사진 용량 한도 ${width}px`, async ({ browser }) => {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 })
    try {
      const page = await context.newPage()
      await page.goto('/')
      await expect(page.getByRole('article')).toHaveCount(12)
      await page.evaluate(() => document.fonts.ready)
      await page.waitForLoadState('networkidle')
      const photos = await page.evaluate(() =>
        (performance.getEntriesByType('resource') as PerformanceResourceTiming[])
          .filter((x) => x.name.endsWith('.webp'))
          .map((x) => ({ file: x.name.split('/').pop(), bytes: x.encodedBodySize })),
      )
      expect(photos.length).toBeGreaterThanOrEqual(4)
      expect(photos.every((x) => x.bytes > 0)).toBeTruthy()
      const bytes = photos.reduce((sum, item) => sum + item.bytes, 0)
      // 같은 사진을 원래의 단일 해상도로 내려받았을 때의 파일 크기와 교차 검증합니다.
      const originalBytes = photos.reduce((sum, item) => {
        const file = item.file?.replace(/-(480|960)\.webp$/, '.webp')
        return sum + statSync(`public/images/${file}`).size
      }, 0)
      console.log({ width, count: photos.length, bytes, originalBytes })
      expect(bytes).toBeLessThan(originalBytes)
      expect(bytes).toBeLessThanOrEqual(budget)
    } finally {
      await context.close()
    }
  })
}
