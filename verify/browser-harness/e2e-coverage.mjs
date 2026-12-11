/**
 * 真机端到端验证（Playwright + 冷浏览器）：
 * A. 冷开工作台：应用脚本下载执行，剖面分包实际下载数为零。
 * B. 进入图册点击查看：剖面分包此时才下载（仅一次）并执行渲染。
 * C. 覆盖复核页面：入口状态、零下载核对、部分/完整报告卡口、违规拦截、补测更新、CSV 导出、跨版本禁用领用。
 */
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:8123'
let pass = 0
function check(name, fn) {
  return Promise.resolve()
    .then(fn)
    .then(() => {
      pass++
      console.log(`✓ ${name}`)
    })
    .catch((err) => {
      console.error(`✗ ${name}`)
      console.error(err)
      process.exitCode = 1
    })
}

const browser = await chromium.launch()
const pageErrors = []

async function coldContext() {
  // 每个入口都用全新上下文：无缓存、无 localStorage，等价冷浏览器画像。
  const context = await browser.newContext()
  const page = await context.newPage()
  page.on('pageerror', (err) => pageErrors.push(String(err)))
  const requests = []
  page.on('request', (req) => requests.push(new URL(req.url()).pathname))
  page.on('response', (res) => {
    if (res.status() >= 400) requests.push(`HTTP${res.status()}:${new URL(res.url()).pathname}`)
  })
  return { context, page, requests }
}

// ---------- A. 冷开工作台：剖面分包零下载 ----------
{
  const { context, page, requests } = await coldContext()
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForSelector('.app-title')

  await check('A1 冷开工作台加载应用脚本与样式各一次', () => {
    assert.equal(requests.filter((p) => p.startsWith('/assets/app-') && p.endsWith('.js')).length, 1)
    assert.equal(requests.filter((p) => p.endsWith('.css')).length, 1)
  })
  await check('A2 冷开工作台剖面分包 profile-*.js 实际下载数为零', () => {
    const profileHits = requests.filter((p) => p.includes('/profile-') && p.endsWith('.js'))
    assert.deepEqual(profileHits, [])
    assert.equal(requests.filter((p) => p.startsWith('HTTP')).length, 0)
  })
  await check('A3 冷开工作台没有请求图册入口 desk.html', () => {
    assert.equal(requests.includes('/desk.html'), false)
  })
  await context.close()
}

// ---------- B. 图册点击后才下载剖面分包 ----------
{
  const { context, page, requests } = await coldContext()
  await page.goto(BASE + '/desk.html', { waitUntil: 'networkidle' })
  await page.waitForSelector('#open')

  await check('B1 图册初开尚未下载剖面分包', () => {
    assert.equal(requests.filter((p) => p.includes('/profile-') && p.endsWith('.js')).length, 0)
  })

  const [profileResponse] = await Promise.all([
    page.waitForResponse((res) => res.url().includes('/profile-') && res.url().endsWith('.js')),
    page.click('#open'),
  ])

  await check('B2 点击「查看沿线剖面」后剖面分包恰好下载一次且 200', () => {
    assert.equal(profileResponse.status(), 200)
    const hits = requests.filter((p) => p.includes('/profile-') && p.endsWith('.js'))
    assert.equal(hits.length, 1)
  })
  await check('B3 分包执行后渲染出三段沿线剖面', async () => {
    const items = await page.locator('#profile li').allTextContents()
    assert.equal(items.length, 3)
    assert.match(items[0], /北坡/)
  })
  await context.close()
}

// ---------- C. 覆盖复核工作台 ----------
{
  const { context, page } = await coldContext()
  await page.goto(BASE + '/coverage', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-testid="candidate-2"]')

  await check('C1 默认选中当前候选 RC2，导航可进入复核页', async () => {
    const checked = await page.locator('[data-testid="select-candidate"]:checked').inputValue()
    assert.equal(checked, '2')
  })

  await check('C2 卡口横幅指出工作台已验证、图册仍待核', async () => {
    const banner = await page.locator('[data-testid="gate-banner"]').textContent()
    assert.match(banner, /已验证入口：工作台冷开/)
    assert.match(banner, /图册·沿线剖面（待核）/)
    assert.match(banner, /不能当作整个候选已通过/)
  })

  await check('C3 零下载核对区显示剖面分包实际下载 0 次', async () => {
    const text = await page.locator('[data-testid="zero-download-check"]').textContent()
    assert.match(text, /profile-chunk\.js/)
    assert.match(text, /0 次/)
  })

  await check('C4 同名分包跨版本显示“内容已变，禁止领用”', async () => {
    const table = await page.locator('table').allTextContents()
    assert.ok(table.some((t) => t.includes('同名内容已变，禁止领用')))
  })

  // 先在仅工作台验证状态下生成报告 → 只能是部分报告
  await page.locator('[data-testid="generate-report"]').click()
  await page.waitForSelector('[data-testid="report-1"]')
  await check('C5 只核首页时生成的报告标记为部分入口、非双入口齐全', async () => {
    const row = await page.locator('[data-testid="report-1"]').textContent()
    assert.match(row, /工作台复核（仅首页）/)
    assert.ok(row.includes('不能当作整个候选已通过'))
  })

  // 违规拦截：工作台采样里给图册分包填下载数 1
  await page.locator('[data-testid="open-observation-workbench"]').click()
  await page.waitForSelector('[data-testid="observation-modal"]')
  await page.fill('[data-testid="obs-time"]', '2026-12-11T09:00')
  await page.fill('[data-testid="obs-profile"]', 'cold-profile-违规用例')
  await page.fill('[data-testid="obs-operator"]', '值班人')
  await page.fill('[data-testid="obs-request-12"]', '1')
  await page.locator('[data-testid="submit-observation"]').click()
  await check('C6 工作台记录剖面下载数>0 被拦截且模态不关闭', async () => {
    const err = await page.locator('[data-testid="observation-modal"] .error-text').textContent()
    assert.match(err, /下载数必须为零/)
    assert.equal(await page.locator('[data-testid="observation-modal"]').isVisible(), true)
  })
  await page.locator('[data-testid="observation-modal"] button[type="button"]').first().click()

  // 补测图册：三个图册资源（10/11/12）请求数 1 且已执行
  await page.locator('[data-testid="open-observation-atlas"]').click()
  await page.waitForSelector('[data-testid="observation-modal"]')
  await page.fill('[data-testid="obs-time"]', '2026-12-11T10:00')
  await page.fill('[data-testid="obs-profile"]', 'cold-profile-全新画像-无缓存')
  await page.fill('[data-testid="obs-operator"]', '值班人')
  for (const id of [10, 11, 12]) {
    await page.fill(`[data-testid="obs-request-${id}"]`, '1')
    await page.check(`[data-testid="obs-executed-${id}"]`)
  }
  await page.locator('[data-testid="submit-observation"]').click()
  await page.waitForSelector('[data-testid="observation-5"]')

  await check('C7 补测后两入口均已验证，横幅转齐全提示', async () => {
    const banner = await page.locator('[data-testid="gate-banner"]').textContent()
    assert.match(banner, /两个入口均已验证/)
    const candidateRow = await page.locator('[data-testid="candidate-2"]').textContent()
    const verifiedCount = (candidateRow.match(/已验证/g) ?? []).length
    assert.equal(verifiedCount, 2)
  })

  await check('C8 原工作台采样记录保留（含异常历史），新增图册观测可查', async () => {
    const ids = await page.locator('tbody [data-testid^="observation-"]').evaluateAll((els) =>
      els.map((el) => el.getAttribute('data-testid')),
    )
    assert.ok(ids.includes('observation-3'))
    assert.ok(ids.includes('observation-4'))
    assert.ok(ids.includes('observation-5'))
  })

  // 覆盖判断更新：分包从“未获执行”变为“仅图册点击后执行”
  await check('C9 剖面分包覆盖判断更新为仅图册点击后执行，依据双入口可各自核对', async () => {
    const row = await page.locator('[data-testid="finding-12"]').textContent()
    assert.ok(row.includes('仅图册点击后执行'))
    assert.match(row, /请求[\s\S]*1[\s\S]*次/)
    assert.ok(row.includes('未执行')) // 工作台证据仍是未执行
    assert.ok(row.includes('已执行')) // 图册证据已执行
  })

  // 生成完整报告
  await page.locator('[data-testid="generate-report"]').click()
  await page.waitForSelector('[data-testid="report-2"]')
  await check('C10 补测后新报告为双入口齐全并注明替代 R-1', async () => {
    const row = await page.locator('[data-testid="report-2"]').textContent()
    assert.ok(row.includes('双入口齐全'))
    assert.ok(row.includes('R-1'))
  })

  // CSV 导出核对
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-testid="report-2"] button', { hasText: 'CSV' }).click(),
  ])
  await check('C11 导出 CSV 含卡口说明、三类判断与请求/执行依据', async () => {
    assert.match(download.suggestedFilename(), /^coverage-report-.*\.csv$/)
    const stream = await download.createReadStream()
    const chunks = []
    for await (const chunk of stream) chunks.push(chunk)
    const content = Buffer.concat(chunks).toString('utf-8')
    assert.ok(content.includes('双入口齐全'))
    assert.ok(content.includes('仅图册点击后执行'))
    assert.ok(content.includes('首页用过的资源'))
    assert.ok(content.includes('请求1次'))
    assert.ok(content.includes('profile-chunk.js'))
  })

  await check('C12 整个会话无页面级 JS 报错', () => {
    assert.deepEqual(pageErrors, [])
  })

  await context.close()
}

await browser.close()
console.log(`\n${process.exitCode ? '存在失败用例' : `真机复核全部 ${pass} 项通过`}`)
process.exit(process.exitCode ?? 0)
