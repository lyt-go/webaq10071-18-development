/**
 * 双入口覆盖复核的本地服务：编排 domain/coverage.ts 的纯规则，
 * 负责落盘、报告留存与导出。共享工作台不写业务判断。
 */
import {
  carryOverCheck,
  candidateEntryStates,
  ENTRIES,
  ENTRY_BY_KEY,
  evaluateReport,
  latestObservation,
  validateCandidate,
  validateObservation,
  validateResources,
  type BrowserObservation,
  type CarryOverInfo,
  type CoverageFinding,
  type CoverageReport,
  type CoverageResource,
  type EntryKey,
  type EntryState,
  type ObservationInput,
  type ReleaseCandidate,
  type ResourceInput,
  type ResourceRequestRecord,
} from '@/domain/coverage'
import {
  coverageState,
  nextId,
  persist,
  resetCoverage,
  type CoverageState,
} from '@/data/coverage-store'

export interface ServiceResult<T = undefined> {
  ok: boolean
  message: string
  data?: T
}

// ========== 查询 ==========

export function listCandidates(): ReleaseCandidate[] {
  return [...coverageState().candidates].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
}

export function getCandidate(candidateId: number): ReleaseCandidate | undefined {
  return coverageState().candidates.find((item) => item.id === candidateId)
}

export function resourcesOfCandidate(candidateId: number): CoverageResource[] {
  return coverageState().resources.filter((item) => item.candidateId === candidateId)
}

export function observationsOfCandidate(candidateId: number): BrowserObservation[] {
  return coverageState().observations
    .filter((item) => item.candidateId === candidateId)
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
}

export function entryStatesOfCandidate(candidateId: number): EntryState[] {
  return candidateEntryStates(coverageState().observations, candidateId)
}

export function reportsOfCandidate(candidateId: number): CoverageReport[] {
  return coverageState().reports
    .filter((item) => item.candidateId === candidateId)
    .sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt))
}

export function latestReport(candidateId: number): CoverageReport | undefined {
  return reportsOfCandidate(candidateId)[0]
}

export function findResource(resourceId: number): CoverageResource | undefined {
  return coverageState().resources.find((item) => item.id === resourceId)
}

export function carryOverForResource(resource: CoverageResource): CarryOverInfo | null {
  const state = coverageState()
  return carryOverCheck(resource, state.candidates, state.resources, state.observations)
}

// ========== 发布候选 ==========

export function createCandidate(
  values: { buildId: string; version: string; createdAt: string; note: string },
  resources: ResourceInput[],
): ServiceResult<ReleaseCandidate> {
  const state = coverageState()
  const errors = [
    ...validateCandidate(values, state.candidates),
    ...validateResources(resources),
  ]
  if (errors.length) return { ok: false, message: `登记未通过：${errors.join('、')}` }

  const candidate: ReleaseCandidate = {
    id: nextId('candidate'),
    buildId: values.buildId.trim(),
    version: values.version.trim(),
    createdAt: values.createdAt.trim(),
    note: values.note.trim(),
  }
  const newResources: CoverageResource[] = resources.map((row) => ({
    id: nextId('resource'),
    candidateId: candidate.id,
    entryKey: row.entryKey,
    path: row.path.trim(),
    contentHash: row.contentHash.trim(),
    kind: row.kind,
    bytes: row.bytes,
  }))
  persist({
    ...state,
    candidates: [...state.candidates, candidate],
    resources: [...state.resources, ...newResources],
  })
  return { ok: true, message: `发布候选 ${candidate.buildId} 已登记，含 ${newResources.length} 个构建产物`, data: candidate }
}

// ========== 浏览器采样 ==========

export function createObservation(input: ObservationInput): ServiceResult<BrowserObservation> {
  const state = coverageState()
  const errors = validateObservation(input, state.resources)
  if (errors.length) return { ok: false, message: `采样未通过：${errors.join('、')}` }

  const observation: BrowserObservation = {
    id: nextId('observation'),
    candidateId: input.candidateId,
    entryKey: input.entryKey,
    observedAt: input.observedAt.trim(),
    browserProfile: input.browserProfile.trim(),
    operator: input.operator.trim(),
    requests: input.requests.map((record) => ({ ...record })),
    abnormal: input.abnormal,
    note: input.note.trim(),
  }
  persist({ ...state, observations: [...state.observations, observation] })
  return {
    ok: true,
    message: `${ENTRY_BY_KEY[input.entryKey].name}采样已登记（观测 #${observation.id}）`,
    data: observation,
  }
}

/** 把候选下全部资源展开成采样表单默认行，未采样资源默认零请求 —— 零下载要显式可核对。 */
export function blankRequests(candidateId: number, entryKey: EntryKey): ResourceRequestRecord[] {
  return resourcesOfCandidate(candidateId).map((resource) => ({
    resourceId: resource.id,
    requestCount: 0,
    executed: false,
  }))
}

// ========== 报告生成（含卡口） ==========

export function generateReport(
  candidateId: number,
  generatedBy: string,
): ServiceResult<CoverageReport> {
  const state = coverageState()
  const candidate = state.candidates.find((item) => item.id === candidateId)
  if (!candidate) return { ok: false, message: `没有找到编号为 ${candidateId} 的发布候选` }

  const evaluation = evaluateReport(candidate, state.resources, state.observations)
  if (!evaluation.allowed || !evaluation.draft) {
    return { ok: false, message: evaluation.reason ?? '当前没有任何入口完成验证，不能生成报告' }
  }

  const previous = latestReport(candidateId) ?? null
  const report: CoverageReport = {
    id: nextId('report'),
    candidateId,
    generatedAt: new Date().toISOString(),
    generatedBy: generatedBy.trim() || '值班人',
    scope: evaluation.draft.scope,
    complete: evaluation.draft.complete,
    passedEntries: evaluation.draft.passedEntries,
    pendingEntries: evaluation.draft.pendingEntries,
    summary: evaluation.draft.summary,
    findings: evaluation.draft.findings,
    gatingMessage: evaluation.draft.gatingMessage,
    supersedesReportId: previous?.id ?? null,
  }
  persist({ ...state, reports: [...state.reports, report] })
  return {
    ok: true,
    message: report.complete
      ? `双入口齐全报告已生成（报告 #${report.id}），可作为本次构建的完整发布依据`
      : `部分入口报告已生成（报告 #${report.id}）：${report.gatingMessage}`,
    data: report,
  }
}

// ========== 导出 ==========

function csvCell(value: unknown): string {
  let text = value === null || value === undefined ? '' : String(value)
  if (/^[=+@-]/.test(text)) text = `'${text}`
  return `"${text.replace(/"/g, '""')}"`
}

const FINDING_LABEL: Record<CoverageFinding, string> = {
  首页已用: '首页用过的资源',
  点击后执行: '仅图册点击后执行',
  未获执行: '未获得执行资料',
}

export function reportToCsv(report: CoverageReport): { filename: string; content: string } {
  const state = coverageState()
  const candidate = state.candidates.find((item) => item.id === report.candidateId)
  const lines: string[] = [
    ['发布候选', candidate?.buildId ?? '', '版本', candidate?.version ?? ''].map(csvCell).join(','),
    ['报告编号', `R-${report.id}`, '生成时刻', report.generatedAt].map(csvCell).join(','),
    ['覆盖范围', report.scope, '是否双入口齐全', report.complete ? '是' : '否'].map(csvCell).join(','),
    ['卡口说明', report.gatingMessage].map(csvCell).join(','),
    '',
    ['资源ID', '所属入口', '资源路径', '类型', '内容哈希', '覆盖判断', '请求总数', '执行入口', '采样依据'].map(csvCell).join(','),
  ]
  for (const finding of report.findings) {
    const evidence = finding.evidence
      .map((item) => `${ENTRY_BY_KEY[item.entryKey].name}/观测#${item.observationId}/请求${item.requestCount}次/${item.executed ? '已执行' : '未执行'}`)
      .join('；')
    lines.push(
      [
        finding.resourceId,
        ENTRY_BY_KEY[finding.entryKey].name,
        finding.path,
        finding.kind,
        finding.contentHash,
        FINDING_LABEL[finding.classification],
        finding.requestTotal,
        finding.executedBy.map((key) => ENTRY_BY_KEY[key].name).join('、'),
        evidence,
      ].map(csvCell).join(','),
    )
  }
  return {
    filename: `coverage-report-${candidate?.buildId ?? report.candidateId}-R${report.id}.csv`,
    content: `﻿${lines.join('\n')}`,
  }
}

export function reportJson(report: CoverageReport): { filename: string; content: string } {
  const state = coverageState()
  const candidate = state.candidates.find((item) => item.id === report.candidateId)
  const payload = {
    report,
    candidate,
    entryStates: entryStatesOfCandidate(report.candidateId).map((item) => ({
      entry: item.entry.name,
      status: item.status,
      totalSamples: item.totalSamples,
      abnormalSamples: item.abnormalSamples,
      latestObservationId: item.latest?.id ?? null,
    })),
  }
  return {
    filename: `coverage-report-${candidate?.buildId ?? report.candidateId}-R${report.id}.json`,
    content: JSON.stringify(payload, null, 2),
  }
}

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  document.body.appendChild(anchor)
  anchor.click()
  document.body.removeChild(anchor)
  URL.revokeObjectURL(url)
}

export function downloadReport(report: CoverageReport, format: 'csv' | 'json'): void {
  const file = format === 'csv' ? reportToCsv(report) : reportJson(report)
  triggerDownload(file.filename, file.content, format === 'csv' ? 'text/csv;charset=utf-8' : 'application/json')
}

export function resetAllCoverage(): void {
  resetCoverage()
}

export { ENTRIES, ENTRY_BY_KEY, latestObservation }
export type { CoverageState }
