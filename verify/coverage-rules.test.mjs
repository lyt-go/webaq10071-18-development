/**
 * 双入口覆盖复核的领域规则验证（node 直跑，不依赖浏览器）。
 * 覆盖题述全部关键点：零下载、卡口、哈希领用、补测留痕、两入口齐全。
 */
import assert from 'node:assert/strict'
import {
  ENTRIES,
  FINDING_HOMEPAGE_USED,
  FINDING_CLICK_EXECUTED,
  FINDING_NOT_EXECUTED,
  ENTRY_STATUS_VERIFIED,
  ENTRY_STATUS_PENDING,
  ENTRY_STATUS_ABNORMAL,
  validateObservation,
  validateCandidate,
  validateResources,
  candidateEntryStates,
  buildFindings,
  evaluateReport,
  carryOverCheck,
} from './coverage.mjs'
import { COVERAGE_SEED } from './coverage-seed.mjs'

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

const { candidates, resources, observations } = COVERAGE_SEED
const rc1 = candidates.find((c) => c.id === 1)
const rc2 = candidates.find((c) => c.id === 2)

// 1. 示例数据形态：两个候选、各自含图册分包
check('两个发布候选均登记了同名 profile-chunk 分包', () => {
  const paths = resources.filter((r) => r.path === '/assets/profile-chunk.js')
  assert.equal(paths.length, 2)
  assert.notEqual(paths[0].contentHash, paths[1].contentHash, '两版哈希必须不同')
})

// 2. 冷开工作台：剖面分包实际下载数为零（零记录可核对）
check('RC2 工作台最新采样中剖面分包下载数为零', () => {
  const states = candidateEntryStates(observations, rc2.id)
  const wb = states.find((s) => s.entry.key === 'workbench')
  assert.equal(wb.status, ENTRY_STATUS_VERIFIED)
  const chunk = resources.find((r) => r.candidateId === rc2.id && r.path === '/assets/profile-chunk.js')
  const record = wb.latest.requests.find((r) => r.resourceId === chunk.id)
  assert.equal(record.requestCount, 0)
  assert.equal(record.executed, false)
})

// 3. RC2 工作台已验证、图册待核
check('RC2：工作台已验证，图册仍待核', () => {
  const states = candidateEntryStates(observations, rc2.id)
  assert.equal(states.find((s) => s.entry.key === 'workbench').status, ENTRY_STATUS_VERIFIED)
  assert.equal(states.find((s) => s.entry.key === 'atlas').status, ENTRY_STATUS_PENDING)
})

// 4. 卡口：只核过首页可以生成部分报告，但不能当作整个候选通过
check('RC2 仅允许生成部分入口报告，且明确未齐全', () => {
  const eval1 = evaluateReport(rc2, resources, observations)
  assert.equal(eval1.allowed, true)
  assert.equal(eval1.draft.complete, false)
  assert.deepEqual(eval1.draft.passedEntries, ['workbench'])
  assert.deepEqual(eval1.draft.pendingEntries, ['atlas'])
  assert.match(eval1.draft.gatingMessage, /不能当作整个候选已通过/)
})

// 5. RC1 两入口齐全 → 完整报告
check('RC1 双入口齐全，可生成完整报告', () => {
  const eval1 = evaluateReport(rc1, resources, observations)
  assert.equal(eval1.allowed, true)
  assert.equal(eval1.draft.complete, true)
  assert.deepEqual([...eval1.draft.passedEntries].sort(), ['atlas', 'workbench'])
})

// 6. 三类覆盖判断：首页已用 / 点击后执行 / 未获执行
check('RC1 覆盖判断三分法正确', () => {
  const findings = buildFindings(rc1.id, resources, observations)
  const appJs = findings.find((f) => f.path === '/assets/app-3f2a91.js')
  const chunk = findings.find((f) => f.path === '/assets/profile-chunk.js')
  assert.equal(appJs.classification, FINDING_HOMEPAGE_USED)
  assert.equal(chunk.classification, FINDING_CLICK_EXECUTED)
  const findings2 = buildFindings(rc2.id, resources, observations)
  const rc2Chunk = findings2.find((f) => f.path === '/assets/profile-chunk.js')
  assert.equal(rc2Chunk.classification, FINDING_NOT_EXECUTED, 'RC2 图册未测，分包应判未获执行')
})

// 7. 请求数与执行标记可各自核对
check('证据里请求数与执行标记分开记录', () => {
  const findings = buildFindings(rc1.id, resources, observations)
  const chunk = findings.find((f) => f.path === '/assets/profile-chunk.js')
  const wbEvidence = chunk.evidence.find((e) => e.entryKey === 'workbench')
  const atlasEvidence = chunk.evidence.find((e) => e.entryKey === 'atlas')
  assert.equal(wbEvidence.requestCount, 0)
  assert.equal(wbEvidence.executed, false)
  assert.equal(atlasEvidence.requestCount, 1)
  assert.equal(atlasEvidence.executed, true)
})

// 8. 同名内容已变不能领用前一版结论
check('RC2 profile-chunk 与 RC1 同名但哈希不同，领用核对判不可复用', () => {
  const rc2Chunk = resources.find((r) => r.candidateId === rc2.id && r.path === '/assets/profile-chunk.js')
  const info = carryOverCheck(rc2Chunk, candidates, resources, observations)
  assert.ok(info)
  assert.equal(info.hashMatch, false)
  assert.equal(info.reusable, false)
  assert.match(info.reason, /不能领用前一版的已执行结论/)
})

// 9. 哈希一致的同名资源可参考
check('同路径同哈希的历史结论标记为可参考', () => {
  const indexHtml = resources.find((r) => r.candidateId === rc2.id && r.path === '/index.html')
  const info = carryOverCheck(indexHtml, candidates, resources, observations)
  // index.html 在 RC1 已执行且哈希一致
  assert.ok(info)
  assert.equal(info.hashMatch, true)
  assert.equal(info.reusable, true)
})

// 10. 校验：工作台采样里图册资源下载数大于零必须报错
check('工作台冷开记录图册资源下载数>0 时校验拦截', () => {
  const bad = {
    candidateId: rc2.id,
    entryKey: 'workbench',
    observedAt: '2026-12-09T10:00:00',
    browserProfile: 'cold-profile-x',
    operator: '测试',
    abnormal: false,
    note: '',
    requests: resources
      .filter((r) => r.candidateId === rc2.id)
      .map((r) => ({
        resourceId: r.id,
        requestCount: r.entryKey === 'atlas' ? 1 : 1,
        executed: r.entryKey === 'workbench',
      })),
  }
  const errors = validateObservation(bad, resources)
  assert.ok(errors.some((e) => e.includes('下载数必须为零')))
})

// 11. 校验：请求数为零不能标已执行
check('请求数为零却标已执行会被拦截', () => {
  const target = resources.find((r) => r.candidateId === rc2.id && r.entryKey === 'workbench')
  const errors = validateObservation(
    {
      candidateId: rc2.id,
      entryKey: 'workbench',
      observedAt: '2026-12-09T10:00:00',
      browserProfile: 'cold-profile-x',
      operator: '测试',
      abnormal: false,
      note: '',
      requests: [{ resourceId: target.id, requestCount: 0, executed: true }],
    },
    resources,
  )
  assert.ok(errors.some((e) => e.includes('请求数为零')))
})

// 12. 校验：图册采样没有任何图册资源下载会被拦截
check('图册采样缺少图册资源下载记录会被拦截', () => {
  const errors = validateObservation(
    {
      candidateId: rc2.id,
      entryKey: 'atlas',
      observedAt: '2026-12-09T11:00:00',
      browserProfile: 'cold-profile-x',
      operator: '测试',
      abnormal: false,
      note: '',
      requests: [],
    },
    resources,
  )
  assert.ok(errors.some((e) => e.includes('至少一个图册资源')))
})

// 13. 异常采样不产生已验证结论；补测后原记录仍在、状态更新
check('RC2 工作台有异常历史采样，最新复测转已验证且原记录保留', () => {
  const history = observations.filter((o) => o.candidateId === rc2.id && o.entryKey === 'workbench')
  assert.equal(history.length, 2)
  assert.equal(history[0].abnormal, true)
  assert.equal(history[1].abnormal, false)
  const states = candidateEntryStates(observations, rc2.id)
  const wb = states.find((s) => s.entry.key === 'workbench')
  assert.equal(wb.status, ENTRY_STATUS_VERIFIED)
  assert.equal(wb.abnormalSamples, 1)
  assert.equal(wb.totalSamples, 2)
})

// 14. 补测图册后：RC2 双入口齐全，分包从“未获执行”变“点击后执行”
check('补测图册后 RC2 变为双入口齐全且分包归类更新', () => {
  const chunk = resources.find((r) => r.candidateId === rc2.id && r.path === '/assets/profile-chunk.js')
  const deskJs = resources.find((r) => r.candidateId === rc2.id && r.path === '/assets/desk-22d0f8.js')
  const deskHtml = resources.find((r) => r.candidateId === rc2.id && r.path === '/desk.html')
  const atlasObs = {
    id: 5,
    candidateId: rc2.id,
    entryKey: 'atlas',
    observedAt: '2026-12-09T11:10:00',
    browserProfile: 'cold-profile-全新画像-无缓存',
    operator: '李敏',
    abnormal: false,
    note: '补测：点击查看沿线剖面',
    requests: resources
      .filter((r) => r.candidateId === rc2.id)
      .map((r) => {
        const hit = r.entryKey === 'atlas'
        return { resourceId: r.id, requestCount: hit ? 1 : 0, executed: hit }
      }),
  }
  const errors = validateObservation(atlasObs, resources)
  assert.deepEqual(errors, [])
  const merged = [...observations, atlasObs]
  const states = candidateEntryStates(merged, rc2.id)
  assert.equal(states.find((s) => s.entry.key === 'atlas').status, ENTRY_STATUS_VERIFIED)
  const eval1 = evaluateReport(rc2, resources, merged)
  assert.equal(eval1.draft.complete, true)
  const findings = buildFindings(rc2.id, resources, merged)
  assert.equal(findings.find((f) => f.resourceId === chunk.id).classification, FINDING_CLICK_EXECUTED)
  assert.equal(findings.find((f) => f.resourceId === deskJs.id).classification, FINDING_CLICK_EXECUTED)
  assert.equal(findings.find((f) => f.resourceId === deskHtml.id).classification, FINDING_CLICK_EXECUTED)
})

// 15. 没有任何入口验证时禁止生成报告
check('零有效采样时报告卡口直接拒绝', () => {
  const fresh = {
    id: 9,
    buildId: 'build-fresh',
    version: 'v9.9.9',
    createdAt: '2026-12-10T09:00:00',
    note: '',
  }
  const freshResources = [
    { id: 90, candidateId: 9, entryKey: 'workbench', path: '/a.js', contentHash: 'h1', kind: '应用脚本', bytes: 1 },
  ]
  const eval1 = evaluateReport(fresh, freshResources, [])
  assert.equal(eval1.allowed, false)
  assert.match(eval1.reason, /不能生成任何覆盖报告/)
})

// 16. 候选与资源表单校验
check('重复构建编号、空资源、跨入口请求等校验齐全', () => {
  assert.ok(validateCandidate({ buildId: rc1.buildId, version: 'x', createdAt: '2026-12-10T09:00:00' }, candidates).length > 0)
  assert.ok(validateResources([]).some((e) => e.includes('至少登记一个')))
  assert.ok(
    validateResources([
      { entryKey: 'workbench', path: '/a.js', contentHash: 'h', kind: '应用脚本', bytes: 1 },
      { entryKey: 'workbench', path: '/a.js', contentHash: 'h2', kind: '应用脚本', bytes: 1 },
    ]).some((e) => e.includes('重复')),
  )
  // 跨入口请求
  const target = resources.find((r) => r.candidateId === rc2.id && r.entryKey === 'atlas')
  const errors = validateObservation(
    {
      candidateId: rc2.id,
      entryKey: 'workbench',
      observedAt: '2026-12-09T10:00:00',
      browserProfile: 'p',
      operator: 't',
      abnormal: false,
      note: '',
      requests: [
        { resourceId: target.id, requestCount: 2, executed: true },
      ],
    },
    resources,
  )
  assert.ok(errors.some((e) => e.includes('不应请求另一入口')))
})

// 17. 入口定义完整
check('系统固定两个发布入口', () => {
  assert.deepEqual(ENTRIES.map((e) => e.key), ['workbench', 'atlas'])
})

console.log(`\n${process.exitCode ? '存在失败用例' : `全部 ${pass} 项复核通过`}`)
