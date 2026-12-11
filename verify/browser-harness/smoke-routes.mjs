import { chromium } from 'playwright'
const browser = await chromium.launch()
const page = await browser.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e)))
for (const path of ['/', '/timeline', '/export', '/coverage']) {
  await page.goto('http://127.0.0.1:8123' + path, { waitUntil: 'networkidle' })
  const heading = await page.locator('h2').first().textContent()
  console.log(`${path} -> ${heading?.trim()}`)
}
if (errors.length) {
  console.error('页面错误:', errors)
  process.exitCode = 1
} else {
  console.log('回归冒烟通过：原有路由与覆盖复核页均正常，无页面错误')
}
await browser.close()
