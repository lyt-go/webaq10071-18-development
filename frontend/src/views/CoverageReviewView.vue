<template>
  <section class="page" data-module="coverage">
    <header class="page-head">
      <div>
        <h2>双入口执行覆盖复核</h2>
        <p class="page-desc">
          按同一次构建（发布候选）核对两个入口的冷浏览器观测：工作台冷开执行应用脚本、剖面分包下载数为零；
          图册点击后才下载执行剖面分包。覆盖结论与内容哈希绑定，同名分包内容已变不能领用前一版结论。
        </p>
      </div>
      <div class="page-actions">
        <button class="btn primary" data-testid="open-create-candidate" type="button" @click="openCandidateModal">
          登记发布候选
        </button>
        <button class="btn" type="button" @click="resetAll">重置复核数据</button>
      </div>
    </header>

    <div class="stat-row">
      <article class="stat-card">
        <span class="stat-label">发布候选（构建）</span>
        <strong class="stat-value">{{ candidates.length }}</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">浏览器采样总数</span>
        <strong class="stat-value">{{ allObservations.length }}</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">异常采样</span>
        <strong class="stat-value">{{ allObservations.filter((o) => o.abnormal).length }}</strong>
      </article>
      <article class="stat-card">
        <span class="stat-label">已留存报告</span>
        <strong class="stat-value">{{ allReports.length }}</strong>
      </article>
    </div>

    <h3>发布候选</h3>
    <div class="table-scroll">
      <table class="data-table">
        <thead>
          <tr>
            <th>选择</th><th>构建编号</th><th>版本</th><th>构建时刻</th>
            <th>工作台冷开</th><th>图册·沿线剖面</th><th>报告状态</th><th>备注</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="candidate in candidates" :key="candidate.id" :data-testid="`candidate-${candidate.id}`">
            <td>
              <input
                type="radio"
                name="candidate"
                :value="candidate.id"
                :checked="candidate.id === selectedId"
                data-testid="select-candidate"
                @change="selectCandidate(candidate.id)"
              />
            </td>
            <td>{{ candidate.buildId }}</td>
            <td>{{ candidate.version }}</td>
            <td>{{ candidate.createdAt.replace('T', ' ') }}</td>
            <td v-for="state in stateMap(candidate.id)" :key="state.entry.key">
              <span :class="statusClass(state.status)">{{ state.status }}</span>
              <small v-if="state.latest">（观测#{{ state.latest.id }}，共{{ state.totalSamples }}次）</small>
            </td>
            <td>
              <template v-if="reportsMap(candidate.id).length">
                <span :class="latestReportOf(candidate.id)?.complete ? 'pass-tag' : 'warn-tag'">
                  {{ latestReportOf(candidate.id)?.complete ? '双入口齐全' : '仅部分入口' }}
                </span>
                <small>（{{ reportsMap(candidate.id).length }}份）</small>
              </template>
              <span v-else class="muted-text">尚无报告</span>
            </td>
            <td>{{ candidate.note || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <template v-if="selected">
      <div class="section-head">
        <h3>候选 {{ selected.buildId }}（{{ selected.version }}）的入口复核</h3>
      </div>

      <p class="gate-banner" :class="allEntriesVerified ? 'gate-ok' : 'gate-warn'" data-testid="gate-banner">
        {{ gateBannerText }}
      </p>

      <div class="entry-grid">
        <article v-for="state in states" :key="state.entry.key" class="entry-card">
          <header>
            <h4>{{ state.entry.name }}</h4>
            <span :class="statusClass(state.status)">{{ state.status }}</span>
          </header>
          <p class="muted-text">{{ state.entry.desc }}</p>
          <p class="muted-text">触发方式：{{ state.entry.trigger }}</p>
          <dl class="entry-meta">
            <dt>累计采样</dt><dd>{{ state.totalSamples }} 次（异常 {{ state.abnormalSamples }} 次）</dd>
            <dt>最近采样</dt>
            <dd>
              <template v-if="state.latest">
                观测#{{ state.latest.id }} · {{ state.latest.observedAt.replace('T', ' ') }} · {{ state.latest.operator }}
              </template>
              <template v-else>暂无</template>
            </dd>
          </dl>

          <div v-if="state.entry.key === 'workbench'" class="zero-check" data-testid="zero-download-check">
            <strong>剖面分包零下载核对：</strong>
            <template v-if="state.latest">
              <ul>
                <li v-for="row in atlasZeroRows(selected.id, state.latest.id)" :key="row.resourceId">
                  {{ row.path }} —— 实际下载
                  <span :class="row.requestCount === 0 ? 'pass-tag' : 'fail-tag'">{{ row.requestCount }} 次</span>
                </li>
              </ul>
            </template>
            <span v-else class="muted-text">尚未采样，无法核对</span>
          </div>

          <button
            class="btn primary"
            type="button"
            :data-testid="`open-observation-${state.entry.key}`"
            @click="openObservationModal(state.entry.key)"
          >
            登记{{ state.entry.name }}采样
          </button>
        </article>
      </div>

      <h3>构建资源覆盖判断（同一次构建内有效）</h3>
      <p class="status-legend">
        <span class="legend-item">首页已用：{{ findingsSummary.homepageUsed }}</span>
        <span class="legend-item">仅图册点击后执行：{{ findingsSummary.clickExecuted }}</span>
        <span class="legend-item">未获得执行资料：{{ findingsSummary.notExecuted }}</span>
      </p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr>
              <th>所属入口</th><th>资源路径</th><th>类型</th><th>内容哈希</th>
              <th>覆盖判断</th><th>请求总数</th><th>执行入口</th><th>浏览器请求与执行依据</th><th>跨版本领用核对</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="finding in liveFindings" :key="finding.resourceId" :data-testid="`finding-${finding.resourceId}`">
              <td>{{ entryName(finding.entryKey) }}</td>
              <td>{{ finding.path }}</td>
              <td>{{ finding.kind }}</td>
              <td><code>{{ shortHash(finding.contentHash) }}</code></td>
              <td><span :class="findingClass(finding.classification)">{{ findingLabel(finding.classification) }}</span></td>
              <td>{{ finding.requestTotal }}</td>
              <td>{{ finding.executedBy.map(entryName).join('、') || '—' }}</td>
              <td>
                <div v-if="finding.evidence.length" class="evidence-list">
                  <div v-for="ev in finding.evidence" :key="ev.observationId">
                    观测#{{ ev.observationId }}（{{ entryName(ev.entryKey) }}）：请求
                    <strong>{{ ev.requestCount }}</strong> 次，
                    <span :class="ev.executed ? 'pass-tag' : 'warn-tag'">{{ ev.executed ? '已执行' : '未执行' }}</span>
                  </div>
                </div>
                <span v-else class="muted-text">无采样记录</span>
              </td>
              <td>
                <template v-for="resource in resources.filter((r) => r.id === finding.resourceId)" :key="resource.id">
                  <template v-if="carryOverMap[resource.id]">
                    <span :class="carryOverMap[resource.id]!.reusable ? 'pass-tag' : 'fail-tag'">
                      {{ carryOverMap[resource.id]!.reusable ? '哈希一致可参考' : '同名内容已变，禁止领用' }}
                    </span>
                    <small class="carry-reason">{{ carryOverMap[resource.id]!.reason }}</small>
                  </template>
                  <span v-else class="muted-text">无历史同名资源</span>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>浏览器采样历史（原记录保留，补测后按最新观测更新判断）</h3>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>观测编号</th><th>入口</th><th>采样时刻</th><th>浏览器画像</th><th>值班人</th><th>判定</th><th>附注</th></tr>
          </thead>
          <tbody>
            <tr v-for="obs in observations" :key="obs.id" :data-testid="`observation-${obs.id}`">
              <td>#{{ obs.id }}</td>
              <td>{{ entryName(obs.entryKey) }}</td>
              <td>{{ obs.observedAt.replace('T', ' ') }}</td>
              <td>{{ obs.browserProfile }}</td>
              <td>{{ obs.operator }}</td>
              <td><span :class="obs.abnormal ? 'fail-tag' : 'pass-tag'">{{ obs.abnormal ? '异常待复测' : '有效' }}</span></td>
              <td>{{ obs.note || '—' }}</td>
            </tr>
            <tr v-if="!observations.length">
              <td colspan="7" class="empty-state">该候选还没有采样记录</td>
            </tr>
          </tbody>
        </table>
      </div>

      <h3>入口覆盖报告</h3>
      <div class="report-actions">
        <button class="btn primary" type="button" data-testid="generate-report" @click="onGenerateReport">
          生成本次报告
        </button>
        <span class="muted-text">至少一个入口已验证才能生成；只核过首页时仅能出工作台复核报告，不会被当作整个候选通过。</span>
      </div>
      <p v-if="reportMessage" :class="reportError ? 'error-text' : 'ok-text'" data-testid="report-message">
        {{ reportMessage }}
      </p>
      <div class="table-scroll">
        <table class="data-table">
          <thead>
            <tr><th>报告编号</th><th>生成时刻</th><th>办理人</th><th>覆盖范围</th><th>卡口说明</th><th>替代报告</th><th>导出</th></tr>
          </thead>
          <tbody>
            <tr v-for="report in reports" :key="report.id" :data-testid="`report-${report.id}`">
              <td>R-{{ report.id }}</td>
              <td>{{ report.generatedAt.replace('T', ' ') }}</td>
              <td>{{ report.generatedBy }}</td>
              <td><span :class="report.complete ? 'pass-tag' : 'warn-tag'">{{ report.scope }}</span></td>
              <td>{{ report.gatingMessage }}</td>
              <td>{{ report.supersedesReportId ? `R-${report.supersedesReportId}` : '首版' }}</td>
              <td class="row-actions">
                <button class="link" type="button" @click="download(report, 'csv')">CSV</button>
                <button class="link" type="button" @click="download(report, 'json')">JSON</button>
              </td>
            </tr>
            <tr v-if="!reports.length">
              <td colspan="7" class="empty-state">尚未生成报告</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- 登记发布候选 -->
    <div v-if="candidateModal" class="modal-backdrop" data-testid="candidate-modal">
      <form class="modal modal-wide" @submit.prevent="submitCandidate">
        <h3>登记发布候选与构建产物</h3>
        <label class="create-field"><span>构建编号（同一次构建归属）</span>
          <input v-model="candidateForm.buildId" data-testid="candidate-build-id" required />
        </label>
        <label class="create-field"><span>发布版本</span>
          <input v-model="candidateForm.version" data-testid="candidate-version" required />
        </label>
        <label class="create-field"><span>构建时刻</span>
          <input v-model="candidateForm.createdAt" type="datetime-local" data-testid="candidate-created-at" required />
        </label>
        <label class="create-field"><span>备注</span>
          <input v-model="candidateForm.note" data-testid="candidate-note" />
        </label>

        <h4>构建产物（内容哈希是跨版本身份，路径同名不代表同内容）</h4>
        <div v-for="(row, index) in candidateForm.resources" :key="index" class="resource-row">
          <select v-model="row.entryKey" data-testid="resource-entry">
            <option v-for="entry in ENTRIES" :key="entry.key" :value="entry.key">{{ entry.name }}</option>
          </select>
          <input v-model="row.path" placeholder="资源路径，如 /assets/profile-chunk.js" data-testid="resource-path" required />
          <input v-model="row.contentHash" placeholder="内容哈希 sha256:…" data-testid="resource-hash" required />
          <select v-model="row.kind" data-testid="resource-kind">
            <option v-for="kind in RESOURCE_KINDS" :key="kind" :value="kind">{{ kind }}</option>
          </select>
          <input v-model.number="row.bytes" type="number" min="0" placeholder="字节" data-testid="resource-bytes" required />
          <button class="btn" type="button" @click="candidateForm.resources.splice(index, 1)">删除</button>
        </div>
        <button class="btn" type="button" @click="addResourceRow">增加一行产物</button>

        <p v-if="formError" class="error-text">{{ formError }}</p>
        <div class="page-actions">
          <button class="btn" type="button" @click="candidateModal = false">取消</button>
          <button class="btn primary" data-testid="submit-candidate" type="submit">确认登记</button>
        </div>
      </form>
    </div>

    <!-- 登记浏览器采样 -->
    <div v-if="observationModal" class="modal-backdrop" data-testid="observation-modal">
      <form class="modal modal-wide" @submit.prevent="submitObservation">
        <h3>登记{{ entryName(observationForm.entryKey) }}的冷浏览器采样</h3>
        <div class="obs-form-grid">
          <label class="create-field"><span>采样时刻</span>
            <input v-model="observationForm.observedAt" type="datetime-local" data-testid="obs-time" required />
          </label>
          <label class="create-field"><span>浏览器画像</span>
            <input v-model="observationForm.browserProfile" placeholder="cold-profile-全新画像-无缓存" data-testid="obs-profile" required />
          </label>
          <label class="create-field"><span>值班人</span>
            <input v-model="observationForm.operator" data-testid="obs-operator" required />
          </label>
          <label class="create-field checkbox-field">
            <input v-model="observationForm.abnormal" type="checkbox" data-testid="obs-abnormal" />
            <span>本次采样判异常（保留记录，等待复测）</span>
          </label>
        </div>
        <label class="create-field"><span>采样附注</span>
          <input v-model="observationForm.note" data-testid="obs-note" />
        </label>

        <h4>资源请求与执行（请求数与执行标记分开填，零下载要显式记 0）</h4>
        <div class="table-scroll">
          <table class="data-table">
            <thead><tr><th>入口</th><th>资源</th><th>请求次数</th><th>已执行</th></tr></thead>
            <tbody>
              <tr v-for="record in observationForm.requests" :key="record.resourceId">
                <td>{{ entryName(resourceById(record.resourceId)?.entryKey) }}</td>
                <td>
                  {{ resourceById(record.resourceId)?.path }}
                  <code class="hash-inline">{{ shortHash(resourceById(record.resourceId)?.contentHash ?? '') }}</code>
                </td>
                <td>
                  <input
                    v-model.number="record.requestCount"
                    type="number"
                    min="0"
                    class="count-input"
                    :data-testid="`obs-request-${record.resourceId}`"
                  />
                </td>
                <td>
                  <input
                    v-model="record.executed"
                    type="checkbox"
                    :disabled="record.requestCount === 0"
                    :data-testid="`obs-executed-${record.resourceId}`"
                  />
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <p v-if="formError" class="error-text">{{ formError }}</p>
        <div class="page-actions">
          <button class="btn" type="button" @click="observationModal = false">取消</button>
          <button class="btn primary" data-testid="submit-observation" type="submit">确认采样</button>
        </div>
      </form>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'

import {
  blankRequests,
  carryOverForResource,
  createCandidate,
  createObservation,
  downloadReport,
  generateReport,
  listCandidates,
  reportsOfCandidate,
  resetAllCoverage,
  resourcesOfCandidate,
  type ServiceResult,
} from '@/api/coverage-service'
import {
  ENTRIES,
  ENTRY_BY_KEY,
  FINDING_CLICK_EXECUTED,
  FINDING_HOMEPAGE_USED,
  FINDING_NOT_EXECUTED,
  buildFindings,
  candidateEntryStates,
  shortHash,
  type BrowserObservation,
  type CoverageFinding,
  type CoverageReport,
  type CoverageResource,
  type EntryKey,
  type EntryState,
  type EntryStatus,
  type ObservationInput,
  type ReleaseCandidate,
  type ResourceInput,
  type ResourceRequestRecord,
} from '@/domain/coverage'
import { coverageState } from '@/data/coverage-store'

const RESOURCE_KINDS = ['入口文档', '应用脚本', '样式表', '分包', '静态资源'] as const

// 本地 store 的模块缓存不是 Vue 响应式，沿用工作台约定：用 ref 持有快照，每次变更后 reload 重取。
const candidates = ref<ReleaseCandidate[]>([])
const selectedId = ref<number | null>(null)
const resources = ref<CoverageResource[]>([])
const observations = ref<BrowserObservation[]>([])
const reports = ref<CoverageReport[]>([])
const allObservations = ref<BrowserObservation[]>([])
const allReports = ref<CoverageReport[]>([])

const candidateModal = ref(false)
const observationModal = ref(false)
const formError = ref('')
const reportMessage = ref('')
const reportError = ref(false)

const candidateForm = ref<{
  buildId: string
  version: string
  createdAt: string
  note: string
  resources: ResourceInput[]
}>(emptyCandidateForm())

const observationForm = ref<ObservationInput>(emptyObservationForm())

function emptyCandidateForm() {
  return {
    buildId: '',
    version: '',
    createdAt: '',
    note: '',
    resources: [
      { entryKey: 'workbench' as EntryKey, path: '', contentHash: '', kind: '应用脚本' as ResourceInput['kind'], bytes: 0 },
    ],
  }
}

function emptyObservationForm(): ObservationInput {
  return {
    candidateId: 0,
    entryKey: 'workbench',
    observedAt: '',
    browserProfile: '',
    operator: '',
    requests: [],
    abnormal: false,
    note: '',
  }
}

const selected = computed(() => candidates.value.find((item) => item.id === selectedId.value) ?? null)
// 入口状态直接从响应式观测 ref 推导，确保补测后即时刷新（不依赖非响应式 store 缓存）。
const states = computed<EntryState[]>(() =>
  selected.value ? candidateEntryStates(allObservations.value, selected.value.id) : [],
)

// 候选总览表按候选ID取状态，同样基于响应式观测 ref。
const statesByCandidate = computed(() => {
  const map = new Map<number, EntryState[]>()
  for (const candidate of candidates.value) {
    map.set(candidate.id, candidateEntryStates(allObservations.value, candidate.id))
  }
  return map
})

const allEntriesVerified = computed(() =>
  states.value.length > 0 && states.value.every((state) => state.status === '已验证'),
)

const gateBannerText = computed(() => {
  if (!selected.value) return ''
  const verified = states.value.filter((state) => state.status === '已验证').map((state) => state.entry.name)
  const rest = states.value.filter((state) => state.status !== '已验证').map((state) => `${state.entry.name}（${state.status}）`)
  if (rest.length === 0) {
    return `两个入口均已验证：${verified.join('、')}。可以办理双入口齐全的完整覆盖报告。`
  }
  if (verified.length === 0) {
    return `尚无入口完成验证：${rest.join('、')}。此时不能生成任何覆盖报告。`
  }
  return `已验证入口：${verified.join('、')}；仍待核：${rest.join('、')}。可先出部分入口复核报告，但不能当作整个候选已通过。`
})

// 即时覆盖判断基于当前观测快照（报告里的判断则冻结在生成时刻）。
const liveFindings = computed(() =>
  selected.value ? buildFindings(selected.value.id, resources.value, observations.value) : [],
)

const findingsSummary = computed(() => ({
  homepageUsed: liveFindings.value.filter((item) => item.classification === FINDING_HOMEPAGE_USED).length,
  clickExecuted: liveFindings.value.filter((item) => item.classification === FINDING_CLICK_EXECUTED).length,
  notExecuted: liveFindings.value.filter((item) => item.classification === FINDING_NOT_EXECUTED).length,
}))

const carryOverMap = computed<Record<number, ReturnType<typeof carryOverForResource>>>(() => {
  const map: Record<number, ReturnType<typeof carryOverForResource>> = {}
  for (const resource of resources.value) {
    map[resource.id] = carryOverForResource(resource)
  }
  return map
})

function stateMap(candidateId: number): EntryState[] {
  return statesByCandidate.value.get(candidateId) ?? []
}

function reportsMap(candidateId: number): CoverageReport[] {
  return reportsOfCandidate(candidateId)
}

function latestReportOf(candidateId: number): CoverageReport | undefined {
  return reportsOfCandidate(candidateId)[0]
}

function entryName(key: EntryKey | undefined): string {
  return key ? ENTRY_BY_KEY[key].name : '—'
}

function resourceById(id: number): CoverageResource | undefined {
  return coverageState().resources.find((item) => item.id === id)
}

function findingLabel(classification: CoverageFinding): string {
  if (classification === FINDING_HOMEPAGE_USED) return '首页用过的资源'
  if (classification === FINDING_CLICK_EXECUTED) return '仅图册点击后执行'
  return '未获得执行资料'
}

function findingClass(classification: CoverageFinding): string {
  if (classification === FINDING_HOMEPAGE_USED) return 'pass-tag'
  if (classification === FINDING_CLICK_EXECUTED) return 'warn-tag'
  return 'fail-tag'
}

function statusClass(status: EntryStatus): string {
  if (status === '已验证') return 'pass-tag'
  if (status === '异常待复测') return 'fail-tag'
  return 'warn-tag'
}

function atlasZeroRows(candidateId: number, observationId: number) {
  const obs = observations.value.find((item) => item.id === observationId)
  if (!obs) return []
  return resources.value
    .filter((resource) => resource.candidateId === candidateId && resource.entryKey === 'atlas')
    .map((resource) => ({
      resourceId: resource.id,
      path: resource.path,
      requestCount: obs.requests.find((record) => record.resourceId === resource.id)?.requestCount ?? 0,
    }))
}

function selectCandidate(id: number) {
  selectedId.value = id
  loadSelected()
  reportMessage.value = ''
}

function openCandidateModal() {
  candidateForm.value = emptyCandidateForm()
  formError.value = ''
  candidateModal.value = true
}

function addResourceRow() {
  candidateForm.value.resources.push({
    entryKey: 'atlas',
    path: '',
    contentHash: '',
    kind: '分包',
    bytes: 0,
  })
}

function submitCandidate() {
  formError.value = ''
  const form = candidateForm.value
  const result: ServiceResult<ReleaseCandidate> = createCandidate(
    { buildId: form.buildId, version: form.version, createdAt: form.createdAt, note: form.note },
    form.resources.map((row) => ({ ...row, bytes: Number.isFinite(row.bytes) ? Math.trunc(row.bytes) : 0 })),
  )
  if (!result.ok) {
    formError.value = result.message
    return
  }
  candidateModal.value = false
  reload()
  if (result.data) selectedId.value = result.data.id
  loadSelected()
}

function openObservationModal(entryKey: EntryKey) {
  if (!selected.value) return
  observationForm.value = {
    ...emptyObservationForm(),
    candidateId: selected.value.id,
    entryKey,
    requests: blankRequests(selected.value.id, entryKey),
  }
  formError.value = ''
  observationModal.value = true
}

function submitObservation() {
  formError.value = ''
  const form = observationForm.value
  const requests: ResourceRequestRecord[] = form.requests.map((record) => ({
    resourceId: record.resourceId,
    requestCount: Number.isFinite(record.requestCount) ? Math.max(0, Math.trunc(record.requestCount)) : 0,
    executed: record.requestCount > 0 && record.executed,
  }))
  const result = createObservation({ ...form, requests })
  if (!result.ok) {
    formError.value = result.message
    return
  }
  observationModal.value = false
  reportMessage.value = result.message
  reportError.value = false
  reload()
}

function onGenerateReport() {
  if (!selected.value) return
  const result = generateReport(selected.value.id, '值班人')
  reportMessage.value = result.message
  reportError.value = !result.ok
  reload()
}

function download(report: CoverageReport, format: 'csv' | 'json') {
  downloadReport(report, format)
}

function resetAll() {
  if (confirm('确定重置全部覆盖复核数据为初始示例吗？当前登记将丢失。')) {
    resetAllCoverage()
    reload()
  }
}

// 读取选中候选的明细快照，驱动该候选下所有响应式计算属性。
function loadSelected() {
  if (selectedId.value === null) {
    resources.value = []
    observations.value = []
    reports.value = []
    return
  }
  resources.value = resourcesOfCandidate(selectedId.value)
  observations.value = coverageState().observations
    .filter((item) => item.candidateId === selectedId.value)
    .sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt))
  reports.value = reportsOfCandidate(selectedId.value)
}

function reload() {
  candidates.value = listCandidates()
  allObservations.value = coverageState().observations
  allReports.value = coverageState().reports
  if (selectedId.value === null && candidates.value.length) {
    selectedId.value = candidates.value[0].id
  }
  if (selectedId.value !== null && !candidates.value.some((item) => item.id === selectedId.value)) {
    selectedId.value = candidates.value[0]?.id ?? null
  }
  loadSelected()
}

onMounted(reload)
</script>

<style scoped>
.section-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin: 24px 0 12px;
}
.muted-text {
  color: var(--muted);
  font-size: 12px;
}
.gate-banner {
  border-radius: 10px;
  padding: 12px 16px;
  font-size: 13px;
  margin: 8px 0 16px;
}
.gate-warn {
  background: #feebc8;
  color: #9a4b00;
  border: 1px solid #f0c674;
}
.gate-ok {
  background: #c6f6d5;
  color: #1b5e21;
  border: 1px solid #86d39c;
}
.entry-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(320px, 1fr));
  gap: 14px;
  margin-bottom: 20px;
}
.entry-card {
  background: #fff;
  border: 1px solid var(--border);
  border-radius: 10px;
  padding: 16px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.entry-card header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.entry-card h4 {
  margin: 0;
}
.entry-meta {
  display: grid;
  grid-template-columns: 84px 1fr;
  gap: 4px 8px;
  margin: 0;
  font-size: 12px;
}
.entry-meta dt {
  color: var(--muted);
}
.entry-meta dd {
  margin: 0;
}
.zero-check {
  background: #f5f7f4;
  border-radius: 8px;
  padding: 10px 12px;
  font-size: 12px;
}
.zero-check ul {
  margin: 6px 0 0;
  padding-left: 18px;
}
.evidence-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
}
.carry-reason {
  display: block;
  color: var(--muted);
  margin-top: 4px;
}
.report-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 8px 0;
  flex-wrap: wrap;
}
.ok-text {
  color: #1b5e21;
}
.modal-wide {
  width: min(860px, 100%);
}
.resource-row {
  display: grid;
  grid-template-columns: 130px 1.4fr 1.2fr 100px 90px 70px;
  gap: 8px;
  margin-bottom: 8px;
  align-items: center;
}
.resource-row input,
.resource-row select {
  padding: 6px 8px;
  border: 1px solid #9eafa4;
  border-radius: 6px;
  font: inherit;
  min-width: 0;
}
.obs-form-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}
.checkbox-field {
  display: flex;
  align-items: center;
  gap: 8px;
}
.checkbox-field input {
  width: auto;
}
.count-input {
  width: 90px;
  padding: 6px 8px;
  border: 1px solid #9eafa4;
  border-radius: 6px;
}
.hash-inline {
  display: block;
  color: var(--muted);
  font-size: 11px;
}
</style>
