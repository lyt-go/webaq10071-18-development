import type { BrowserObservation, CoverageResource, ReleaseCandidate } from '@/domain/coverage'

// 双入口发布浏览器执行覆盖复核的示例数据。
// 叙事线：
// - RC1（2026.10 构建）：工作台冷开、图册点击两个入口都已验证，报告双入口齐全。
// - RC2（2026.12 当前候选）：先在冷浏览器核工作台初开（剖面分包下载数为零），
//   还没进入图册；同名 profile 分包路径未变、内容哈希已变，不能领用 RC1 的执行结论。

export interface CoverageSeed {
  candidates: ReleaseCandidate[]
  resources: CoverageResource[]
  observations: BrowserObservation[]
}

export const COVERAGE_SEED: CoverageSeed = {
  candidates: [
    {
      id: 1,
      buildId: 'build-2026.10.0-3f2a91',
      version: 'v2.5.0',
      createdAt: '2026-10-18T09:00:00',
      note: '上一版已发布候选，双入口采样齐全',
    },
    {
      id: 2,
      buildId: 'build-2026.12.0-8c1d47',
      version: 'v2.6.0',
      createdAt: '2026-12-08T09:30:00',
      note: '当前发布候选：工作台已核，图册入口待补测',
    },
  ],
  resources: [
    // ---- RC1 构建产物 ----
    { id: 1, candidateId: 1, entryKey: 'workbench', path: '/index.html', contentHash: 'sha256:8f1a2c44d7b9e0f2', kind: '入口文档', bytes: 612 },
    { id: 2, candidateId: 1, entryKey: 'workbench', path: '/assets/app-3f2a91.js', contentHash: 'sha256:51bd9d0f72c41a8e', kind: '应用脚本', bytes: 184320 },
    { id: 3, candidateId: 1, entryKey: 'workbench', path: '/assets/app-77ce10.css', contentHash: 'sha256:2e77ab10c93d4f55', kind: '样式表', bytes: 28672 },
    { id: 4, candidateId: 1, entryKey: 'atlas', path: '/desk.html', contentHash: 'sha256:c04d19a5b8f3e267', kind: '入口文档', bytes: 486 },
    { id: 5, candidateId: 1, entryKey: 'atlas', path: '/assets/desk-19ab33.js', contentHash: 'sha256:9d2e55b10a77c4e1', kind: '应用脚本', bytes: 12288 },
    {
      id: 6,
      candidateId: 1,
      entryKey: 'atlas',
      path: '/assets/profile-chunk.js',
      contentHash: 'sha256:7c4e91a033bb82d5',
      kind: '分包',
      bytes: 9216,
    },
    // ---- RC2 构建产物：profile-chunk 路径同名、哈希已变 ----
    { id: 7, candidateId: 2, entryKey: 'workbench', path: '/index.html', contentHash: 'sha256:8f1a2c44d7b9e0f2', kind: '入口文档', bytes: 612 },
    { id: 8, candidateId: 2, entryKey: 'workbench', path: '/assets/app-8c1d47.js', contentHash: 'sha256:66f0a3e21d85c9b4', kind: '应用脚本', bytes: 190464 },
    { id: 9, candidateId: 2, entryKey: 'workbench', path: '/assets/app-77ce10.css', contentHash: 'sha256:2e77ab10c93d4f55', kind: '样式表', bytes: 28672 },
    { id: 10, candidateId: 2, entryKey: 'atlas', path: '/desk.html', contentHash: 'sha256:c04d19a5b8f3e267', kind: '入口文档', bytes: 486 },
    { id: 11, candidateId: 2, entryKey: 'atlas', path: '/assets/desk-22d0f8.js', contentHash: 'sha256:14ab77e52c90f8d3', kind: '应用脚本', bytes: 12544 },
    {
      id: 12,
      candidateId: 2,
      entryKey: 'atlas',
      path: '/assets/profile-chunk.js',
      contentHash: 'sha256:b08d34f77e21ca69',
      kind: '分包',
      bytes: 9472,
    },
  ],
  observations: [
    // ---- RC1 工作台冷开：图册资源下载数全部为零（显式零记录） ----
    {
      id: 1,
      candidateId: 1,
      entryKey: 'workbench',
      observedAt: '2026-10-18T10:05:00',
      browserProfile: 'cold-profile-无缓存-无ServiceWorker',
      operator: '王鹏',
      abnormal: false,
      note: '冷浏览器核对工作台初开，应用脚本执行，剖面分包下载数为零',
      requests: [
        { resourceId: 1, requestCount: 1, executed: true },
        { resourceId: 2, requestCount: 1, executed: true },
        { resourceId: 3, requestCount: 1, executed: true },
        { resourceId: 4, requestCount: 0, executed: false },
        { resourceId: 5, requestCount: 0, executed: false },
        { resourceId: 6, requestCount: 0, executed: false },
      ],
    },
    // ---- RC1 图册点击：profile 分包实际下载并执行 ----
    {
      id: 2,
      candidateId: 1,
      entryKey: 'atlas',
      observedAt: '2026-10-18T10:12:00',
      browserProfile: 'cold-profile-无缓存-无ServiceWorker',
      operator: '王鹏',
      abnormal: false,
      note: '同一冷浏览器进入图册，点击查看沿线剖面后剖面分包下载执行',
      requests: [
        { resourceId: 1, requestCount: 0, executed: false },
        { resourceId: 2, requestCount: 0, executed: false },
        { resourceId: 3, requestCount: 0, executed: false },
        { resourceId: 4, requestCount: 1, executed: true },
        { resourceId: 5, requestCount: 1, executed: true },
        { resourceId: 6, requestCount: 1, executed: true },
      ],
    },
    // ---- RC2 工作台冷开：先有一条异常采样（漏记零下载），复测后转已验证 ----
    {
      id: 3,
      candidateId: 2,
      entryKey: 'workbench',
      observedAt: '2026-12-08T10:02:00',
      browserProfile: 'cold-profile-无缓存-无ServiceWorker',
      operator: '李敏',
      abnormal: true,
      note: '首测画像疑似带缓存，资源请求序列与冷开预期不符，判异常待复测',
      requests: [
        { resourceId: 7, requestCount: 1, executed: true },
        { resourceId: 8, requestCount: 1, executed: true },
        { resourceId: 9, requestCount: 1, executed: true },
        { resourceId: 10, requestCount: 0, executed: false },
        { resourceId: 11, requestCount: 0, executed: false },
        { resourceId: 12, requestCount: 0, executed: false },
      ],
    },
    {
      id: 4,
      candidateId: 2,
      entryKey: 'workbench',
      observedAt: '2026-12-08T10:20:00',
      browserProfile: 'cold-profile-全新画像-无缓存',
      operator: '李敏',
      abnormal: false,
      note: '复测确认：冷开工作台执行应用脚本，profile-chunk 实际下载数为零',
      requests: [
        { resourceId: 7, requestCount: 1, executed: true },
        { resourceId: 8, requestCount: 1, executed: true },
        { resourceId: 9, requestCount: 1, executed: true },
        { resourceId: 10, requestCount: 0, executed: false },
        { resourceId: 11, requestCount: 0, executed: false },
        { resourceId: 12, requestCount: 0, executed: false },
      ],
    },
  ],
}
