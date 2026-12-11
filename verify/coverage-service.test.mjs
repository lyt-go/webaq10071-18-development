/**
 * 服务层端到端验证：localStorage 桩 + 全部落盘/卡口/导出流程。
 */
import assert from 'node:assert/strict'

// ---- 最小 localStorage / window 桩，必须在 import 服务前安装 ----
const memory = new Map()
globalThis.window = {
  localStorage: {
    getItem: (k) => (memory.has(k) ? memory.get(k) : null),
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k),
  },
}

const svc = await import('./coverage-service.mjs')

let pass = 0
function check(name, fn) {
  try {
    fn()
    pass++
    console.log(`✓ ${name}`)
  } catch (err) {
    console.error(`✗ ${name}`)
    console.error(err)
    process.exitCode = 1
  }
}

// 初始播种
const candidates = svc.listCandidates()
check('播种两个发布候选，当前候选 RC2 排在前', () => {
  assert.equal(candidates.length, 2)
  assert.equal(candidates[0].buildId, 'build-2026.12.0-8c1d47')
})

const rc2 = candidates.find((c) => c.version === 'v2.6.0')
const rc1 = candidates.find((c) => c.version === 'v2.5.0')

check('RC2 入口状态：工作台已验证、图册待核', () => {
  const states = svc.entryStatesOfCandidate(rc2.id)
  assert.equal(states.find((s) => s.entry.key === 'workbench').status, '已验证')
  assert.equal(states.find((s) => s.entry.key === 'atlas').status, '待核')
})

// 卡口 1：零验证禁止出报告 —— 新建一个没有采样的候选
const fresh = svc.createCandidate(
  { buildId: 'build-fresh-001', version: 'v3.0.0', createdAt: '2026-12-10T09:00:00', note: '新候选' },
  [
    { entryKey: 'workbench', path: '/assets/app-x.js', contentHash: 'sha256:xxx', kind: '应用脚本', bytes: 100 },
    { entryKey: 'atlas', path: '/assets/profile-chunk.js', contentHash: 'sha256:yyy', kind: '分包', bytes: 50 },
  ],
)
check('新候选可登记且资源一并落盘', () => {
  assert.equal(fresh.ok, true)
  assert.equal(svc.resourcesOfCandidate(fresh.data.id).length, 2)
})

check('没有任何入口验证时生成报告被拒绝', () => {
  const r = svc.generateReport(fresh.data.id, '值班人')
  assert.equal(r.ok, false)
  assert.match(r.message, /不能生成任何覆盖报告/)
  assert.equal(svc.reportsOfCandidate(fresh.data.id).length, 0)
})

// 工作台零下载采样（显式 0）
const blank = svc.blankRequests(fresh.data.id, 'workbench')
const wbRequests = blank.map((r) => {
  const resource = svc.findResource(r.resourceId)
  const hit = resource.entryKey === 'workbench'
  return { resourceId: r.resourceId, requestCount: hit ? 1 : 0, executed: hit }
})
const wbObs = svc.createObservation({
  candidateId: fresh.data.id,
  entryKey: 'workbench',
  observedAt: '2026-12-10T10:00:00',
  browserProfile: 'cold-profile-全新画像-无缓存',
  operator: '值班人',
  requests: wbRequests,
  abnormal: false,
  note: '冷开工作台，剖面分包下载数为零',
})
check('工作台冷开采样（剖面零下载）登记成功', () => assert.equal(wbObs.ok, true))

// 卡口 2：只核首页 → 允许部分报告，但标记不齐全
const partial = svc.generateReport(fresh.data.id, '值班人')
check('只核过首页能出部分入口报告，且明确不能代表整个候选', () => {
  assert.equal(partial.ok, true)
  assert.equal(partial.data.complete, false)
  assert.deepEqual(partial.data.passedEntries, ['workbench'])
  assert.deepEqual(partial.data.pendingEntries, ['atlas'])
  assert.match(partial.data.gatingMessage, /不能当作整个候选已通过/)
  assert.equal(partial.data.scope, '工作台复核（仅首页）')
})

// 报告里的判断冻结在生成时刻：此时分包应是未获执行
check('部分报告中剖面分包判为未获得执行资料', () => {
  const chunkFinding = partial.data.findings.find((f) => f.path === '/assets/profile-chunk.js')
  assert.equal(chunkFinding.classification, '未获执行')
  assert.equal(chunkFinding.requestTotal, 0)
})

// 违规采样拦截：工作台记录剖面下载数 > 0
const bad = svc.createObservation({
  candidateId: fresh.data.id,
  entryKey: 'workbench',
  observedAt: '2026-12-10T10:30:00',
  browserProfile: 'cold-profile-x',
  operator: '值班人',
  abnormal: false,
  note: '',
  requests: svc.blankRequests(fresh.data.id, 'workbench').map((r) => ({
    resourceId: r.resourceId,
    requestCount: 1,
    executed: true,
  })),
})
check('工作台冷开剖面下载数>0 的采样被拦截，不落盘', () => {
  assert.equal(bad.ok, false)
  assert.match(bad.message, /下载数必须为零/)
})

// 补测图册
const atlasRequests = svc.blankRequests(fresh.data.id, 'atlas').map((r) => {
  const resource = svc.findResource(r.resourceId)
  const hit = resource.entryKey === 'atlas'
  return { resourceId: r.resourceId, requestCount: hit ? 1 : 0, executed: hit }
})
const atlasObs = svc.createObservation({
  candidateId: fresh.data.id,
  entryKey: 'atlas',
  observedAt: '2026-12-10T11:00:00',
  browserProfile: 'cold-profile-全新画像-无缓存',
  operator: '值班人',
  requests: atlasRequests,
  abnormal: false,
  note: '进入图册点击查看沿线剖面，分包下载执行',
})
check('图册点击采样登记成功，原工作台采样仍保留', () => {
  assert.equal(atlasObs.ok, true)
  assert.equal(svc.observationsOfCandidate(fresh.data.id).length, 2)
})

// 卡口 3：双入口齐全 → 完整报告
const full = svc.generateReport(fresh.data.id, '值班人')
check('补测后生成双入口齐全完整报告', () => {
  assert.equal(full.ok, true)
  assert.equal(full.data.complete, true)
  assert.deepEqual([...full.data.passedEntries].sort(), ['atlas', 'workbench'])
  assert.equal(full.data.pendingEntries.length, 0)
  assert.equal(full.data.supersedesReportId, partial.data.id, '新报告应注明替代的上一版')
})

check('完整报告中剖面分包改判为仅图册点击后执行，且请求/执行依据可各自核对', () => {
  const chunkFinding = full.data.findings.find((f) => f.path === '/assets/profile-chunk.js')
  assert.equal(chunkFinding.classification, '点击后执行')
  assert.equal(chunkFinding.requestTotal, 1)
  const wbEv = chunkFinding.evidence.find((e) => e.entryKey === 'workbench')
  const atEv = chunkFinding.evidence.find((e) => e.entryKey === 'atlas')
  assert.equal(wbEv.requestCount, 0)
  assert.equal(wbEv.executed, false)
  assert.equal(atEv.requestCount, 1)
  assert.equal(atEv.executed, true)
})

// 同名内容已变的领用核对
check('同名 profile-chunk 因哈希变化禁止领用历史结论', () => {
  const freshChunk = svc.resourcesOfCandidate(fresh.data.id).find((r) => r.path === '/assets/profile-chunk.js')
  const info = svc.carryOverForResource(freshChunk)
  assert.ok(info)
  assert.equal(info.reusable, false)
  assert.match(info.reason, /不能领用前一版的已执行结论/)
})

// 导出内容核对
check('CSV 导出含卡口说明、三类判断与采样依据列', () => {
  const file = svc.reportToCsv(full.data)
  assert.match(file.filename, /coverage-report-.*\.csv/)
  assert.ok(file.content.includes('双入口齐全'))
  assert.ok(file.content.includes('仅图册点击后执行'))
  assert.ok(file.content.includes('请求1次'))
  assert.ok(file.content.includes('已执行'))
})

check('JSON 导出含报告、候选与入口状态', () => {
  const file = svc.reportJson(full.data)
  const parsed = JSON.parse(file.content)
  assert.equal(parsed.report.id, full.data.id)
  assert.equal(parsed.entryStates.length, 2)
  assert.ok(parsed.entryStates.every((s) => s.status === '已验证'))
})

// 持久化：重新从 localStorage 读取
check('数据已写入独立 localStorage 键，刷新后仍在', () => {
  assert.ok(memory.has('load-timeline:coverage-review'))
  const raw = JSON.parse(memory.get('load-timeline:coverage-review'))
  assert.equal(raw.candidates.length, 3)
  assert.ok(raw.reports.length >= 2)
  // 不污染时序工作台的存储键
  assert.equal(memory.has('load-timeline:entries'), false)
})

// 重置
check('重置后回到播种数据', () => {
  svc.resetAllCoverage()
  assert.equal(svc.listCandidates().length, 2)
  assert.equal(svc.reportsOfCandidate(rc2.id).length, 0)
})

// RC1 齐全报告与 RC2 部分报告并存场景
check('RC1 可直接出双入口齐全报告，RC2 只能出部分报告', () => {
  const r1 = svc.generateReport(rc1.id, '审核人')
  const r2 = svc.generateReport(rc2.id, '审核人')
  assert.equal(r1.ok, true)
  assert.equal(r1.data.complete, true)
  assert.equal(r2.ok, true)
  assert.equal(r2.data.complete, false)
  assert.match(r2.message, /部分入口报告已生成/)
})

console.log(`\n${process.exitCode ? '存在失败用例' : `全部 ${pass} 项服务层复核通过`}`)
