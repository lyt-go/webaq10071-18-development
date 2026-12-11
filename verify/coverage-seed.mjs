// src/data/coverage-seed.ts
var COVERAGE_SEED = {
  candidates: [
    {
      id: 1,
      buildId: "build-2026.10.0-3f2a91",
      version: "v2.5.0",
      createdAt: "2026-10-18T09:00:00",
      note: "\u4E0A\u4E00\u7248\u5DF2\u53D1\u5E03\u5019\u9009\uFF0C\u53CC\u5165\u53E3\u91C7\u6837\u9F50\u5168"
    },
    {
      id: 2,
      buildId: "build-2026.12.0-8c1d47",
      version: "v2.6.0",
      createdAt: "2026-12-08T09:30:00",
      note: "\u5F53\u524D\u53D1\u5E03\u5019\u9009\uFF1A\u5DE5\u4F5C\u53F0\u5DF2\u6838\uFF0C\u56FE\u518C\u5165\u53E3\u5F85\u8865\u6D4B"
    }
  ],
  resources: [
    // ---- RC1 构建产物 ----
    { id: 1, candidateId: 1, entryKey: "workbench", path: "/index.html", contentHash: "sha256:8f1a2c44d7b9e0f2", kind: "\u5165\u53E3\u6587\u6863", bytes: 612 },
    { id: 2, candidateId: 1, entryKey: "workbench", path: "/assets/app-3f2a91.js", contentHash: "sha256:51bd9d0f72c41a8e", kind: "\u5E94\u7528\u811A\u672C", bytes: 184320 },
    { id: 3, candidateId: 1, entryKey: "workbench", path: "/assets/app-77ce10.css", contentHash: "sha256:2e77ab10c93d4f55", kind: "\u6837\u5F0F\u8868", bytes: 28672 },
    { id: 4, candidateId: 1, entryKey: "atlas", path: "/desk.html", contentHash: "sha256:c04d19a5b8f3e267", kind: "\u5165\u53E3\u6587\u6863", bytes: 486 },
    { id: 5, candidateId: 1, entryKey: "atlas", path: "/assets/desk-19ab33.js", contentHash: "sha256:9d2e55b10a77c4e1", kind: "\u5E94\u7528\u811A\u672C", bytes: 12288 },
    {
      id: 6,
      candidateId: 1,
      entryKey: "atlas",
      path: "/assets/profile-chunk.js",
      contentHash: "sha256:7c4e91a033bb82d5",
      kind: "\u5206\u5305",
      bytes: 9216
    },
    // ---- RC2 构建产物：profile-chunk 路径同名、哈希已变 ----
    { id: 7, candidateId: 2, entryKey: "workbench", path: "/index.html", contentHash: "sha256:8f1a2c44d7b9e0f2", kind: "\u5165\u53E3\u6587\u6863", bytes: 612 },
    { id: 8, candidateId: 2, entryKey: "workbench", path: "/assets/app-8c1d47.js", contentHash: "sha256:66f0a3e21d85c9b4", kind: "\u5E94\u7528\u811A\u672C", bytes: 190464 },
    { id: 9, candidateId: 2, entryKey: "workbench", path: "/assets/app-77ce10.css", contentHash: "sha256:2e77ab10c93d4f55", kind: "\u6837\u5F0F\u8868", bytes: 28672 },
    { id: 10, candidateId: 2, entryKey: "atlas", path: "/desk.html", contentHash: "sha256:c04d19a5b8f3e267", kind: "\u5165\u53E3\u6587\u6863", bytes: 486 },
    { id: 11, candidateId: 2, entryKey: "atlas", path: "/assets/desk-22d0f8.js", contentHash: "sha256:14ab77e52c90f8d3", kind: "\u5E94\u7528\u811A\u672C", bytes: 12544 },
    {
      id: 12,
      candidateId: 2,
      entryKey: "atlas",
      path: "/assets/profile-chunk.js",
      contentHash: "sha256:b08d34f77e21ca69",
      kind: "\u5206\u5305",
      bytes: 9472
    }
  ],
  observations: [
    // ---- RC1 工作台冷开：图册资源下载数全部为零（显式零记录） ----
    {
      id: 1,
      candidateId: 1,
      entryKey: "workbench",
      observedAt: "2026-10-18T10:05:00",
      browserProfile: "cold-profile-\u65E0\u7F13\u5B58-\u65E0ServiceWorker",
      operator: "\u738B\u9E4F",
      abnormal: false,
      note: "\u51B7\u6D4F\u89C8\u5668\u6838\u5BF9\u5DE5\u4F5C\u53F0\u521D\u5F00\uFF0C\u5E94\u7528\u811A\u672C\u6267\u884C\uFF0C\u5256\u9762\u5206\u5305\u4E0B\u8F7D\u6570\u4E3A\u96F6",
      requests: [
        { resourceId: 1, requestCount: 1, executed: true },
        { resourceId: 2, requestCount: 1, executed: true },
        { resourceId: 3, requestCount: 1, executed: true },
        { resourceId: 4, requestCount: 0, executed: false },
        { resourceId: 5, requestCount: 0, executed: false },
        { resourceId: 6, requestCount: 0, executed: false }
      ]
    },
    // ---- RC1 图册点击：profile 分包实际下载并执行 ----
    {
      id: 2,
      candidateId: 1,
      entryKey: "atlas",
      observedAt: "2026-10-18T10:12:00",
      browserProfile: "cold-profile-\u65E0\u7F13\u5B58-\u65E0ServiceWorker",
      operator: "\u738B\u9E4F",
      abnormal: false,
      note: "\u540C\u4E00\u51B7\u6D4F\u89C8\u5668\u8FDB\u5165\u56FE\u518C\uFF0C\u70B9\u51FB\u67E5\u770B\u6CBF\u7EBF\u5256\u9762\u540E\u5256\u9762\u5206\u5305\u4E0B\u8F7D\u6267\u884C",
      requests: [
        { resourceId: 1, requestCount: 0, executed: false },
        { resourceId: 2, requestCount: 0, executed: false },
        { resourceId: 3, requestCount: 0, executed: false },
        { resourceId: 4, requestCount: 1, executed: true },
        { resourceId: 5, requestCount: 1, executed: true },
        { resourceId: 6, requestCount: 1, executed: true }
      ]
    },
    // ---- RC2 工作台冷开：先有一条异常采样（漏记零下载），复测后转已验证 ----
    {
      id: 3,
      candidateId: 2,
      entryKey: "workbench",
      observedAt: "2026-12-08T10:02:00",
      browserProfile: "cold-profile-\u65E0\u7F13\u5B58-\u65E0ServiceWorker",
      operator: "\u674E\u654F",
      abnormal: true,
      note: "\u9996\u6D4B\u753B\u50CF\u7591\u4F3C\u5E26\u7F13\u5B58\uFF0C\u8D44\u6E90\u8BF7\u6C42\u5E8F\u5217\u4E0E\u51B7\u5F00\u9884\u671F\u4E0D\u7B26\uFF0C\u5224\u5F02\u5E38\u5F85\u590D\u6D4B",
      requests: [
        { resourceId: 7, requestCount: 1, executed: true },
        { resourceId: 8, requestCount: 1, executed: true },
        { resourceId: 9, requestCount: 1, executed: true },
        { resourceId: 10, requestCount: 0, executed: false },
        { resourceId: 11, requestCount: 0, executed: false },
        { resourceId: 12, requestCount: 0, executed: false }
      ]
    },
    {
      id: 4,
      candidateId: 2,
      entryKey: "workbench",
      observedAt: "2026-12-08T10:20:00",
      browserProfile: "cold-profile-\u5168\u65B0\u753B\u50CF-\u65E0\u7F13\u5B58",
      operator: "\u674E\u654F",
      abnormal: false,
      note: "\u590D\u6D4B\u786E\u8BA4\uFF1A\u51B7\u5F00\u5DE5\u4F5C\u53F0\u6267\u884C\u5E94\u7528\u811A\u672C\uFF0Cprofile-chunk \u5B9E\u9645\u4E0B\u8F7D\u6570\u4E3A\u96F6",
      requests: [
        { resourceId: 7, requestCount: 1, executed: true },
        { resourceId: 8, requestCount: 1, executed: true },
        { resourceId: 9, requestCount: 1, executed: true },
        { resourceId: 10, requestCount: 0, executed: false },
        { resourceId: 11, requestCount: 0, executed: false },
        { resourceId: 12, requestCount: 0, executed: false }
      ]
    }
  ]
};
export {
  COVERAGE_SEED
};
