import { COVERAGE_SEED, type CoverageSeed } from './coverage-seed'
import type { BrowserObservation, CoverageReport, CoverageResource, ReleaseCandidate } from '@/domain/coverage'

// 覆盖复核数据独立存放，和时序工作台的 load-timeline:entries 互不影响。
const STORAGE_KEY = 'load-timeline:coverage-review'

export interface CoverageState extends CoverageSeed {
  reports: CoverageReport[]
  seq: { candidate: number; resource: number; observation: number; report: number }
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function seedState(): CoverageState {
  return {
    candidates: clone(COVERAGE_SEED.candidates),
    resources: clone(COVERAGE_SEED.resources),
    observations: clone(COVERAGE_SEED.observations),
    reports: [],
    seq: {
      candidate: Math.max(0, ...COVERAGE_SEED.candidates.map((item) => item.id)),
      resource: Math.max(0, ...COVERAGE_SEED.resources.map((item) => item.id)),
      observation: Math.max(0, ...COVERAGE_SEED.observations.map((item) => item.id)),
      report: 0,
    },
  }
}

function readStorage(): CoverageState {
  const fallback = seedState()
  if (typeof window === 'undefined' || !window.localStorage) return fallback
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
  try {
    const parsed = JSON.parse(raw) as Partial<CoverageState>
    return {
      candidates: Array.isArray(parsed.candidates) ? parsed.candidates : fallback.candidates,
      resources: Array.isArray(parsed.resources) ? parsed.resources : fallback.resources,
      observations: Array.isArray(parsed.observations) ? parsed.observations : fallback.observations,
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      seq: parsed.seq ?? fallback.seq,
    }
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback))
    return fallback
  }
}

let cache: CoverageState | null = null

export function coverageState(): CoverageState {
  if (cache === null) cache = readStorage()
  return cache
}

export function persist(state: CoverageState): void {
  cache = state
  if (typeof window !== 'undefined' && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  }
}

export function resetCoverage(): CoverageState {
  const fresh = seedState()
  persist(fresh)
  return fresh
}

export function coverageStorageKey(): string {
  return STORAGE_KEY
}

export function nextId(kind: keyof CoverageState['seq']): number {
  const state = coverageState()
  state.seq[kind] += 1
  persist(state)
  return state.seq[kind]
}

export type { ReleaseCandidate, CoverageResource, BrowserObservation, CoverageReport }
