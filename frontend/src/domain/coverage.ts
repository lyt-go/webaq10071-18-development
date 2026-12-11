/**
 * 双入口发布的浏览器执行覆盖复核 —— 纯领域逻辑。
 *
 * 两个发布入口：
 * - workbench（工作台冷开）：冷开工作台只会执行应用脚本，剖面分包下载数必须为零。
 * - atlas（图册·沿线剖面）：进入图册并点击「查看沿线剖面」后才会执行剖面分包。
 *
 * 覆盖结论只在「同一次构建（发布候选）+ 内容哈希一致」内有效；
 * 同名但内容已变的分包不能领用前一版构建的已执行结论。
 * 本文件不触碰 DOM 与 localStorage，方便用 node 直接复核规则。
 */

export type EntryKey = 'workbench' | 'atlas'

export interface EntryDef {
  key: EntryKey
  name: string
  trigger: string
  desc: string
}

export const ENTRIES: EntryDef[] = [
  {
    key: 'workbench',
    name: '工作台冷开',
    trigger: '冷浏览器打开工作台首页',
    desc: '冷开工作台执行应用脚本；剖面分包在此入口的实际下载数必须为零。',
  },
  {
    key: 'atlas',
    name: '图册·沿线剖面',
    trigger: '进入图册后点击「查看沿线剖面」',
    desc: '只有在图册点击查看后，剖面分包才会被下载并执行。',
  },
]

export const ENTRY_BY_KEY: Record<EntryKey, EntryDef> = Object.fromEntries(
  ENTRIES.map((entry) => [entry.key, entry]),
) as Record<EntryKey, EntryDef>

export const RESOURCE_KINDS = ['入口文档', '应用脚本', '样式表', '分包', '静态资源'] as const
export type ResourceKind = (typeof RESOURCE_KINDS)[number]

/** 三类覆盖判断，发布审核人据此辨别资源归属。 */
export const FINDING_HOMEPAGE_USED = '首页已用'
export const FINDING_CLICK_EXECUTED = '点击后执行'
export const FINDING_NOT_EXECUTED = '未获执行'
export type CoverageFinding =
  | typeof FINDING_HOMEPAGE_USED
  | typeof FINDING_CLICK_EXECUTED
  | typeof FINDING_NOT_EXECUTED

export const ENTRY_STATUS_VERIFIED = '已验证'
export const ENTRY_STATUS_PENDING = '待核'
export const ENTRY_STATUS_ABNORMAL = '异常待复测'
export type EntryStatus =
  | typeof ENTRY_STATUS_VERIFIED
  | typeof ENTRY_STATUS_PENDING
  | typeof ENTRY_STATUS_ABNORMAL

/** 发布候选：同一次构建的归属单位。 */
export interface ReleaseCandidate {
  id: number
  buildId: string
  version: string
  createdAt: string
  note: string
}

/** 构建产物资源：路径可能跨版本同名，contentHash 才是内容身份。 */
export interface CoverageResource {
  id: number
  candidateId: number
  entryKey: EntryKey
  path: string
  contentHash: string
  kind: ResourceKind
  bytes: number
}

/** 一次浏览器采样里对单个资源的请求与执行记录（请求数与执行标记分开核对）。 */
export interface ResourceRequestRecord {
  resourceId: number
  requestCount: number
  executed: boolean
}

/** 一次冷浏览器观测（一个入口的一次采样）。 */
export interface BrowserObservation {
  id: number
  candidateId: number
  entryKey: EntryKey
  observedAt: string
  browserProfile: string
  operator: string
  requests: ResourceRequestRecord[]
  abnormal: boolean
  note: string
}

export interface ResourceEvidence {
  entryKey: EntryKey
  observationId: number
  observedAt: string
  requestCount: number
  executed: boolean
}

export interface CoverageFindingRow {
  resourceId: number
  candidateId: number
  entryKey: EntryKey
  path: string
  kind: ResourceKind
  contentHash: string
  classification: CoverageFinding
  requestTotal: number
  executedBy: EntryKey[]
  evidence: ResourceEvidence[]
}

export interface CoverageReport {
  id: number
  candidateId: number
  generatedAt: string
  generatedBy: string
  scope: string
  complete: boolean
  passedEntries: EntryKey[]
  pendingEntries: EntryKey[]
  summary: { total: number; homepageUsed: number; clickExecuted: number; notExecuted: number }
  findings: CoverageFindingRow[]
  gatingMessage: string
  supersedesReportId: number | null
}

// ========== 表单校验 ==========

export function validateCandidate(
  values: { buildId: string; version: string; createdAt: string },
  existing: ReleaseCandidate[],
): string[] {
  const errors: string[] = []
  if (!values.buildId.trim()) errors.push('构建编号')
  if (!values.version.trim()) errors.push('发布版本')
  if (!values.createdAt.trim()) {
    errors.push('构建时刻')
  } else if (Number.isNaN(Date.parse(values.createdAt))) {
    errors.push('构建时刻格式无效（需为 ISO 时间）')
  }
  if (values.buildId.trim() && existing.some((item) => item.buildId === values.buildId.trim())) {
    errors.push(`构建编号 ${values.buildId.trim()} 已登记，不能重复发布同一次构建`)
  }
  return errors
}

export interface ResourceInput {
  entryKey: EntryKey
  path: string
  contentHash: string
  kind: ResourceKind
  bytes: number
}

export function validateResources(rows: ResourceInput[]): string[] {
  const errors: string[] = []
  if (!rows.length) {
    errors.push('至少登记一个构建产物资源')
    return errors
  }
  const seen = new Set<string>()
  rows.forEach((row, index) => {
    const label = `第${index + 1}行`
    if (!ENTRIES.some((entry) => entry.key === row.entryKey)) errors.push(`${label}入口不合法`)
    if (!row.path.trim()) errors.push(`${label}缺少资源路径`)
    if (!row.contentHash.trim()) errors.push(`${label}缺少内容哈希`)
    if (!RESOURCE_KINDS.includes(row.kind)) errors.push(`${label}资源类型不合法`)
    if (!Number.isInteger(row.bytes) || row.bytes < 0) errors.push(`${label}体积需为非负整数`)
    const dedupeKey = `${row.entryKey}:${row.path.trim()}`
    if (seen.has(dedupeKey)) errors.push(`${label}资源路径在同一入口下重复`)
    seen.add(dedupeKey)
  })
  return errors
}

export interface ObservationInput {
  candidateId: number
  entryKey: EntryKey
  observedAt: string
  browserProfile: string
  operator: string
  requests: ResourceRequestRecord[]
  abnormal: boolean
  note: string
}

export function validateObservation(input: ObservationInput, resources: CoverageResource[]): string[] {
  const errors: string[] = []
  if (!ENTRIES.some((entry) => entry.key === input.entryKey)) errors.push('采样入口不合法')
  if (!input.observedAt.trim() || Number.isNaN(Date.parse(input.observedAt))) {
    errors.push('采样时刻格式无效（需为 ISO 时间）')
  }
  if (!input.browserProfile.trim()) errors.push('缺少浏览器画像（冷浏览器需注明无缓存画像）')
  if (!input.operator.trim()) errors.push('缺少采样值班人')

  const candidateResources = resources.filter((row) => row.candidateId === input.candidateId)
  if (!candidateResources.length) {
    errors.push('该候选还没有登记构建产物，无法登记采样')
    return errors
  }

  const byId = new Map(candidateResources.map((row) => [row.id, row]))
  const seenResource = new Set<number>()
  for (const record of input.requests) {
    const resource = byId.get(record.resourceId)
    if (!resource) {
      errors.push(`资源 #${record.resourceId} 不属于本次构建`)
      continue
    }
    if (seenResource.has(record.resourceId)) {
      errors.push(`资源 ${resource.path} 的请求记录重复`)
    }
    seenResource.add(record.resourceId)
    if (!Number.isInteger(record.requestCount) || record.requestCount < 0) {
      errors.push(`资源 ${resource.path} 的请求数需为非负整数`)
    }
    if (record.executed && record.requestCount === 0) {
      errors.push(`资源 ${resource.path} 请求数为零，不能标记为已执行`)
    }
    // 入口隔离：冷开工作台不得下载图册分包；图册页也不会拉工作台应用脚本。
    if (record.requestCount > 0 && resource.entryKey !== input.entryKey) {
      errors.push(
        `${ENTRY_BY_KEY[input.entryKey].name}入口不应请求另一入口（${ENTRY_BY_KEY[resource.entryKey].name}）的资源 ${resource.path}`,
      )
    }
  }

  if (input.entryKey === 'workbench') {
    // 硬规则：工作台初开时剖面分包的实际下载数为零（显式零记录，报告可核对）。
    const leaked = candidateResources
      .filter((row) => row.entryKey === 'atlas')
      .filter((row) => (input.requests.find((record) => record.resourceId === row.id)?.requestCount ?? 0) > 0)
    for (const row of leaked) {
      errors.push(`工作台冷开时剖面资源 ${row.path} 的下载数必须为零，实际记录大于零`)
    }
  }

  if (input.entryKey === 'atlas') {
    const hit = candidateResources
      .filter((row) => row.entryKey === 'atlas')
      .some((row) => (input.requests.find((record) => record.resourceId === row.id)?.requestCount ?? 0) > 0)
    if (!hit) errors.push('图册入口采样必须包含至少一个图册资源的实际下载记录')
  }

  return errors
}

// ========== 入口状态 ==========

export function observationsOfEntry(
  observations: BrowserObservation[],
  candidateId: number,
  entryKey: EntryKey,
): BrowserObservation[] {
  return observations
    .filter((item) => item.candidateId === candidateId && item.entryKey === entryKey)
    .sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt))
}

export function latestObservation(
  observations: BrowserObservation[],
  candidateId: number,
  entryKey: EntryKey,
): BrowserObservation | undefined {
  return observationsOfEntry(observations, candidateId, entryKey).at(-1)
}

export interface EntryState {
  entry: EntryDef
  status: EntryStatus
  latest: BrowserObservation | undefined
  totalSamples: number
  abnormalSamples: number
}

export function entryState(
  observations: BrowserObservation[],
  candidateId: number,
  entryKey: EntryKey,
): EntryState {
  const history = observationsOfEntry(observations, candidateId, entryKey)
  const latest = history.at(-1)
  const status: EntryStatus = !latest
    ? ENTRY_STATUS_PENDING
    : latest.abnormal
      ? ENTRY_STATUS_ABNORMAL
      : ENTRY_STATUS_VERIFIED
  return {
    entry: ENTRY_BY_KEY[entryKey],
    status,
    latest,
    totalSamples: history.length,
    abnormalSamples: history.filter((item) => item.abnormal).length,
  }
}

export function candidateEntryStates(
  observations: BrowserObservation[],
  candidateId: number,
): EntryState[] {
  return ENTRIES.map((entry) => entryState(observations, candidateId, entry.key))
}

// ========== 覆盖判断 ==========

function requestOf(
  observations: BrowserObservation[],
  candidateId: number,
  entryKey: EntryKey,
  resourceId: number,
): ResourceEvidence | undefined {
  const latest = latestObservation(observations, candidateId, entryKey)
  if (!latest) return undefined
  const record = latest.requests.find((item) => item.resourceId === resourceId)
  if (!record) return undefined
  return {
    entryKey,
    observationId: latest.id,
    observedAt: latest.observedAt,
    requestCount: record.requestCount,
    executed: record.executed,
  }
}

export function buildFindings(
  candidateId: number,
  resources: CoverageResource[],
  observations: BrowserObservation[],
): CoverageFindingRow[] {
  return resources
    .filter((row) => row.candidateId === candidateId)
    .map((resource) => {
      const evidence = ENTRIES.map((entry) =>
        requestOf(observations, candidateId, entry.key, resource.id),
      ).filter((item): item is ResourceEvidence => item !== undefined)
      const executedBy = evidence.filter((item) => item.executed).map((item) => item.entryKey)
      const classification: CoverageFinding = executedBy.includes('workbench')
        ? FINDING_HOMEPAGE_USED
        : executedBy.includes('atlas')
          ? FINDING_CLICK_EXECUTED
          : FINDING_NOT_EXECUTED
      return {
        resourceId: resource.id,
        candidateId: resource.candidateId,
        entryKey: resource.entryKey,
        path: resource.path,
        kind: resource.kind,
        contentHash: resource.contentHash,
        classification,
        requestTotal: evidence.reduce((sum, item) => sum + item.requestCount, 0),
        executedBy,
        evidence,
      }
    })
}

// ========== 跨版本领用核对 ==========

export interface CarryOverInfo {
  path: string
  currentHash: string
  priorCandidateId: number
  priorHash: string
  priorEntry: EntryKey
  priorObservedAt: string
  hashMatch: boolean
  reusable: boolean
  reason: string
}

/**
 * 同名分包的历史执行结论领用核对：
 * 只有同路径且内容哈希一致时，历史结论才有参考价值；
 * 哈希不一致（同名但内容已变）一律不可领用。
 */
export function carryOverCheck(
  resource: CoverageResource,
  allCandidates: ReleaseCandidate[],
  allResources: CoverageResource[],
  allObservations: BrowserObservation[],
): CarryOverInfo | null {
  const priorSamePath = allResources
    .filter((row) => row.path === resource.path && row.id !== resource.id)
    .filter((row) => row.candidateId !== resource.candidateId)
    .sort((a, b) => {
      const timeA = Date.parse(allCandidates.find((c) => c.id === a.candidateId)?.createdAt ?? '')
      const timeB = Date.parse(allCandidates.find((c) => c.id === b.candidateId)?.createdAt ?? '')
      return timeB - timeA
    })
  for (const prior of priorSamePath) {
    const priorEvidence = ENTRIES.map((entry) =>
      requestOf(allObservations, prior.candidateId, entry.key, prior.id),
    )
      .filter((item): item is ResourceEvidence => item !== undefined)
      .find((item) => item.executed)
    if (!priorEvidence) continue
    const hashMatch = prior.contentHash === resource.contentHash
    return {
      path: resource.path,
      currentHash: resource.contentHash,
      priorCandidateId: prior.candidateId,
      priorHash: prior.contentHash,
      priorEntry: priorEvidence.entryKey,
      priorObservedAt: priorEvidence.observedAt,
      hashMatch,
      reusable: hashMatch,
      reason: hashMatch
        ? '同路径且内容哈希一致，历史执行结论可参考'
        : `同路径分包内容已变（历史哈希 ${prior.contentHash} ≠ 当前 ${resource.contentHash}），不能领用前一版的已执行结论`,
    }
  }
  return null
}

// ========== 报告生成与卡口 ==========

export interface ReportDraft {
  scope: string
  complete: boolean
  passedEntries: EntryKey[]
  pendingEntries: EntryKey[]
  findings: CoverageFindingRow[]
  summary: CoverageReport['summary']
  gatingMessage: string
}

export interface ReportEvaluation {
  allowed: boolean
  reason?: string
  draft?: ReportDraft
}

export function evaluateReport(
  candidate: ReleaseCandidate,
  resources: CoverageResource[],
  observations: BrowserObservation[],
): ReportEvaluation {
  const states = candidateEntryStates(observations, candidate.id)
  const passedEntries = states
    .filter((state) => state.status === ENTRY_STATUS_VERIFIED)
    .map((state) => state.entry.key)
  const pendingEntries = states
    .filter((state) => state.status !== ENTRY_STATUS_VERIFIED)
    .map((state) => state.entry.key)

  if (passedEntries.length === 0) {
    const pendingNames = states.map((state) => state.entry.name).join('、')
    return {
      allowed: false,
      reason: `两个入口均无有效采样（${pendingNames}都待核），不能生成任何覆盖报告`,
    }
  }

  const findings = buildFindings(candidate.id, resources, observations)
  const summary = {
    total: findings.length,
    homepageUsed: findings.filter((item) => item.classification === FINDING_HOMEPAGE_USED).length,
    clickExecuted: findings.filter((item) => item.classification === FINDING_CLICK_EXECUTED).length,
    notExecuted: findings.filter((item) => item.classification === FINDING_NOT_EXECUTED).length,
  }
  const complete = passedEntries.length === ENTRIES.length
  const passedNames = passedEntries.map((key) => ENTRY_BY_KEY[key].name)
  const pendingNames = pendingEntries.map((key) => ENTRY_BY_KEY[key].name)

  const scope = complete
    ? '双入口齐全'
    : passedEntries.length === 1 && passedEntries[0] === 'workbench'
      ? '工作台复核（仅首页）'
      : `${passedNames.join('、')}复核（部分入口）`

  const gatingMessage = complete
    ? '两入口采样齐全，覆盖结论可作为本次构建的完整发布依据'
    : `仅${passedNames.join('、')}已验证，${pendingNames.join('、')}仍待核；本报告只是部分入口复核结果，不能当作整个候选已通过`

  return {
    allowed: true,
    draft: { scope, complete, passedEntries, pendingEntries, findings, summary, gatingMessage },
  }
}

export function shortHash(hash: string): string {
  return hash.length > 14 ? `${hash.slice(0, 11)}…` : hash
}
