// src/domain/coverage.ts
var ENTRIES = [
  {
    key: "workbench",
    name: "\u5DE5\u4F5C\u53F0\u51B7\u5F00",
    trigger: "\u51B7\u6D4F\u89C8\u5668\u6253\u5F00\u5DE5\u4F5C\u53F0\u9996\u9875",
    desc: "\u51B7\u5F00\u5DE5\u4F5C\u53F0\u6267\u884C\u5E94\u7528\u811A\u672C\uFF1B\u5256\u9762\u5206\u5305\u5728\u6B64\u5165\u53E3\u7684\u5B9E\u9645\u4E0B\u8F7D\u6570\u5FC5\u987B\u4E3A\u96F6\u3002"
  },
  {
    key: "atlas",
    name: "\u56FE\u518C\xB7\u6CBF\u7EBF\u5256\u9762",
    trigger: "\u8FDB\u5165\u56FE\u518C\u540E\u70B9\u51FB\u300C\u67E5\u770B\u6CBF\u7EBF\u5256\u9762\u300D",
    desc: "\u53EA\u6709\u5728\u56FE\u518C\u70B9\u51FB\u67E5\u770B\u540E\uFF0C\u5256\u9762\u5206\u5305\u624D\u4F1A\u88AB\u4E0B\u8F7D\u5E76\u6267\u884C\u3002"
  }
];
var ENTRY_BY_KEY = Object.fromEntries(
  ENTRIES.map((entry) => [entry.key, entry])
);
var RESOURCE_KINDS = ["\u5165\u53E3\u6587\u6863", "\u5E94\u7528\u811A\u672C", "\u6837\u5F0F\u8868", "\u5206\u5305", "\u9759\u6001\u8D44\u6E90"];
var FINDING_HOMEPAGE_USED = "\u9996\u9875\u5DF2\u7528";
var FINDING_CLICK_EXECUTED = "\u70B9\u51FB\u540E\u6267\u884C";
var FINDING_NOT_EXECUTED = "\u672A\u83B7\u6267\u884C";
var ENTRY_STATUS_VERIFIED = "\u5DF2\u9A8C\u8BC1";
var ENTRY_STATUS_PENDING = "\u5F85\u6838";
var ENTRY_STATUS_ABNORMAL = "\u5F02\u5E38\u5F85\u590D\u6D4B";
function validateCandidate(values, existing) {
  const errors = [];
  if (!values.buildId.trim()) errors.push("\u6784\u5EFA\u7F16\u53F7");
  if (!values.version.trim()) errors.push("\u53D1\u5E03\u7248\u672C");
  if (!values.createdAt.trim()) {
    errors.push("\u6784\u5EFA\u65F6\u523B");
  } else if (Number.isNaN(Date.parse(values.createdAt))) {
    errors.push("\u6784\u5EFA\u65F6\u523B\u683C\u5F0F\u65E0\u6548\uFF08\u9700\u4E3A ISO \u65F6\u95F4\uFF09");
  }
  if (values.buildId.trim() && existing.some((item) => item.buildId === values.buildId.trim())) {
    errors.push(`\u6784\u5EFA\u7F16\u53F7 ${values.buildId.trim()} \u5DF2\u767B\u8BB0\uFF0C\u4E0D\u80FD\u91CD\u590D\u53D1\u5E03\u540C\u4E00\u6B21\u6784\u5EFA`);
  }
  return errors;
}
function validateResources(rows) {
  const errors = [];
  if (!rows.length) {
    errors.push("\u81F3\u5C11\u767B\u8BB0\u4E00\u4E2A\u6784\u5EFA\u4EA7\u7269\u8D44\u6E90");
    return errors;
  }
  const seen = /* @__PURE__ */ new Set();
  rows.forEach((row, index) => {
    const label = `\u7B2C${index + 1}\u884C`;
    if (!ENTRIES.some((entry) => entry.key === row.entryKey)) errors.push(`${label}\u5165\u53E3\u4E0D\u5408\u6CD5`);
    if (!row.path.trim()) errors.push(`${label}\u7F3A\u5C11\u8D44\u6E90\u8DEF\u5F84`);
    if (!row.contentHash.trim()) errors.push(`${label}\u7F3A\u5C11\u5185\u5BB9\u54C8\u5E0C`);
    if (!RESOURCE_KINDS.includes(row.kind)) errors.push(`${label}\u8D44\u6E90\u7C7B\u578B\u4E0D\u5408\u6CD5`);
    if (!Number.isInteger(row.bytes) || row.bytes < 0) errors.push(`${label}\u4F53\u79EF\u9700\u4E3A\u975E\u8D1F\u6574\u6570`);
    const dedupeKey = `${row.entryKey}:${row.path.trim()}`;
    if (seen.has(dedupeKey)) errors.push(`${label}\u8D44\u6E90\u8DEF\u5F84\u5728\u540C\u4E00\u5165\u53E3\u4E0B\u91CD\u590D`);
    seen.add(dedupeKey);
  });
  return errors;
}
function validateObservation(input, resources) {
  const errors = [];
  if (!ENTRIES.some((entry) => entry.key === input.entryKey)) errors.push("\u91C7\u6837\u5165\u53E3\u4E0D\u5408\u6CD5");
  if (!input.observedAt.trim() || Number.isNaN(Date.parse(input.observedAt))) {
    errors.push("\u91C7\u6837\u65F6\u523B\u683C\u5F0F\u65E0\u6548\uFF08\u9700\u4E3A ISO \u65F6\u95F4\uFF09");
  }
  if (!input.browserProfile.trim()) errors.push("\u7F3A\u5C11\u6D4F\u89C8\u5668\u753B\u50CF\uFF08\u51B7\u6D4F\u89C8\u5668\u9700\u6CE8\u660E\u65E0\u7F13\u5B58\u753B\u50CF\uFF09");
  if (!input.operator.trim()) errors.push("\u7F3A\u5C11\u91C7\u6837\u503C\u73ED\u4EBA");
  const candidateResources = resources.filter((row) => row.candidateId === input.candidateId);
  if (!candidateResources.length) {
    errors.push("\u8BE5\u5019\u9009\u8FD8\u6CA1\u6709\u767B\u8BB0\u6784\u5EFA\u4EA7\u7269\uFF0C\u65E0\u6CD5\u767B\u8BB0\u91C7\u6837");
    return errors;
  }
  const byId = new Map(candidateResources.map((row) => [row.id, row]));
  const seenResource = /* @__PURE__ */ new Set();
  for (const record of input.requests) {
    const resource = byId.get(record.resourceId);
    if (!resource) {
      errors.push(`\u8D44\u6E90 #${record.resourceId} \u4E0D\u5C5E\u4E8E\u672C\u6B21\u6784\u5EFA`);
      continue;
    }
    if (seenResource.has(record.resourceId)) {
      errors.push(`\u8D44\u6E90 ${resource.path} \u7684\u8BF7\u6C42\u8BB0\u5F55\u91CD\u590D`);
    }
    seenResource.add(record.resourceId);
    if (!Number.isInteger(record.requestCount) || record.requestCount < 0) {
      errors.push(`\u8D44\u6E90 ${resource.path} \u7684\u8BF7\u6C42\u6570\u9700\u4E3A\u975E\u8D1F\u6574\u6570`);
    }
    if (record.executed && record.requestCount === 0) {
      errors.push(`\u8D44\u6E90 ${resource.path} \u8BF7\u6C42\u6570\u4E3A\u96F6\uFF0C\u4E0D\u80FD\u6807\u8BB0\u4E3A\u5DF2\u6267\u884C`);
    }
    if (record.requestCount > 0 && resource.entryKey !== input.entryKey) {
      errors.push(
        `${ENTRY_BY_KEY[input.entryKey].name}\u5165\u53E3\u4E0D\u5E94\u8BF7\u6C42\u53E6\u4E00\u5165\u53E3\uFF08${ENTRY_BY_KEY[resource.entryKey].name}\uFF09\u7684\u8D44\u6E90 ${resource.path}`
      );
    }
  }
  if (input.entryKey === "workbench") {
    const leaked = candidateResources.filter((row) => row.entryKey === "atlas").filter((row) => (input.requests.find((record) => record.resourceId === row.id)?.requestCount ?? 0) > 0);
    for (const row of leaked) {
      errors.push(`\u5DE5\u4F5C\u53F0\u51B7\u5F00\u65F6\u5256\u9762\u8D44\u6E90 ${row.path} \u7684\u4E0B\u8F7D\u6570\u5FC5\u987B\u4E3A\u96F6\uFF0C\u5B9E\u9645\u8BB0\u5F55\u5927\u4E8E\u96F6`);
    }
  }
  if (input.entryKey === "atlas") {
    const hit = candidateResources.filter((row) => row.entryKey === "atlas").some((row) => (input.requests.find((record) => record.resourceId === row.id)?.requestCount ?? 0) > 0);
    if (!hit) errors.push("\u56FE\u518C\u5165\u53E3\u91C7\u6837\u5FC5\u987B\u5305\u542B\u81F3\u5C11\u4E00\u4E2A\u56FE\u518C\u8D44\u6E90\u7684\u5B9E\u9645\u4E0B\u8F7D\u8BB0\u5F55");
  }
  return errors;
}
function observationsOfEntry(observations, candidateId, entryKey) {
  return observations.filter((item) => item.candidateId === candidateId && item.entryKey === entryKey).sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt));
}
function latestObservation(observations, candidateId, entryKey) {
  return observationsOfEntry(observations, candidateId, entryKey).at(-1);
}
function entryState(observations, candidateId, entryKey) {
  const history = observationsOfEntry(observations, candidateId, entryKey);
  const latest = history.at(-1);
  const status = !latest ? ENTRY_STATUS_PENDING : latest.abnormal ? ENTRY_STATUS_ABNORMAL : ENTRY_STATUS_VERIFIED;
  return {
    entry: ENTRY_BY_KEY[entryKey],
    status,
    latest,
    totalSamples: history.length,
    abnormalSamples: history.filter((item) => item.abnormal).length
  };
}
function candidateEntryStates(observations, candidateId) {
  return ENTRIES.map((entry) => entryState(observations, candidateId, entry.key));
}
function requestOf(observations, candidateId, entryKey, resourceId) {
  const latest = latestObservation(observations, candidateId, entryKey);
  if (!latest) return void 0;
  const record = latest.requests.find((item) => item.resourceId === resourceId);
  if (!record) return void 0;
  return {
    entryKey,
    observationId: latest.id,
    observedAt: latest.observedAt,
    requestCount: record.requestCount,
    executed: record.executed
  };
}
function buildFindings(candidateId, resources, observations) {
  return resources.filter((row) => row.candidateId === candidateId).map((resource) => {
    const evidence = ENTRIES.map(
      (entry) => requestOf(observations, candidateId, entry.key, resource.id)
    ).filter((item) => item !== void 0);
    const executedBy = evidence.filter((item) => item.executed).map((item) => item.entryKey);
    const classification = executedBy.includes("workbench") ? FINDING_HOMEPAGE_USED : executedBy.includes("atlas") ? FINDING_CLICK_EXECUTED : FINDING_NOT_EXECUTED;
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
      evidence
    };
  });
}
function carryOverCheck(resource, allCandidates, allResources, allObservations) {
  const priorSamePath = allResources.filter((row) => row.path === resource.path && row.id !== resource.id).filter((row) => row.candidateId !== resource.candidateId).sort((a, b) => {
    const timeA = Date.parse(allCandidates.find((c) => c.id === a.candidateId)?.createdAt ?? "");
    const timeB = Date.parse(allCandidates.find((c) => c.id === b.candidateId)?.createdAt ?? "");
    return timeB - timeA;
  });
  for (const prior of priorSamePath) {
    const priorEvidence = ENTRIES.map(
      (entry) => requestOf(allObservations, prior.candidateId, entry.key, prior.id)
    ).filter((item) => item !== void 0).find((item) => item.executed);
    if (!priorEvidence) continue;
    const hashMatch = prior.contentHash === resource.contentHash;
    return {
      path: resource.path,
      currentHash: resource.contentHash,
      priorCandidateId: prior.candidateId,
      priorHash: prior.contentHash,
      priorEntry: priorEvidence.entryKey,
      priorObservedAt: priorEvidence.observedAt,
      hashMatch,
      reusable: hashMatch,
      reason: hashMatch ? "\u540C\u8DEF\u5F84\u4E14\u5185\u5BB9\u54C8\u5E0C\u4E00\u81F4\uFF0C\u5386\u53F2\u6267\u884C\u7ED3\u8BBA\u53EF\u53C2\u8003" : `\u540C\u8DEF\u5F84\u5206\u5305\u5185\u5BB9\u5DF2\u53D8\uFF08\u5386\u53F2\u54C8\u5E0C ${prior.contentHash} \u2260 \u5F53\u524D ${resource.contentHash}\uFF09\uFF0C\u4E0D\u80FD\u9886\u7528\u524D\u4E00\u7248\u7684\u5DF2\u6267\u884C\u7ED3\u8BBA`
    };
  }
  return null;
}
function evaluateReport(candidate, resources, observations) {
  const states = candidateEntryStates(observations, candidate.id);
  const passedEntries = states.filter((state) => state.status === ENTRY_STATUS_VERIFIED).map((state) => state.entry.key);
  const pendingEntries = states.filter((state) => state.status !== ENTRY_STATUS_VERIFIED).map((state) => state.entry.key);
  if (passedEntries.length === 0) {
    const pendingNames2 = states.map((state) => state.entry.name).join("\u3001");
    return {
      allowed: false,
      reason: `\u4E24\u4E2A\u5165\u53E3\u5747\u65E0\u6709\u6548\u91C7\u6837\uFF08${pendingNames2}\u90FD\u5F85\u6838\uFF09\uFF0C\u4E0D\u80FD\u751F\u6210\u4EFB\u4F55\u8986\u76D6\u62A5\u544A`
    };
  }
  const findings = buildFindings(candidate.id, resources, observations);
  const summary = {
    total: findings.length,
    homepageUsed: findings.filter((item) => item.classification === FINDING_HOMEPAGE_USED).length,
    clickExecuted: findings.filter((item) => item.classification === FINDING_CLICK_EXECUTED).length,
    notExecuted: findings.filter((item) => item.classification === FINDING_NOT_EXECUTED).length
  };
  const complete = passedEntries.length === ENTRIES.length;
  const passedNames = passedEntries.map((key) => ENTRY_BY_KEY[key].name);
  const pendingNames = pendingEntries.map((key) => ENTRY_BY_KEY[key].name);
  const scope = complete ? "\u53CC\u5165\u53E3\u9F50\u5168" : passedEntries.length === 1 && passedEntries[0] === "workbench" ? "\u5DE5\u4F5C\u53F0\u590D\u6838\uFF08\u4EC5\u9996\u9875\uFF09" : `${passedNames.join("\u3001")}\u590D\u6838\uFF08\u90E8\u5206\u5165\u53E3\uFF09`;
  const gatingMessage = complete ? "\u4E24\u5165\u53E3\u91C7\u6837\u9F50\u5168\uFF0C\u8986\u76D6\u7ED3\u8BBA\u53EF\u4F5C\u4E3A\u672C\u6B21\u6784\u5EFA\u7684\u5B8C\u6574\u53D1\u5E03\u4F9D\u636E" : `\u4EC5${passedNames.join("\u3001")}\u5DF2\u9A8C\u8BC1\uFF0C${pendingNames.join("\u3001")}\u4ECD\u5F85\u6838\uFF1B\u672C\u62A5\u544A\u53EA\u662F\u90E8\u5206\u5165\u53E3\u590D\u6838\u7ED3\u679C\uFF0C\u4E0D\u80FD\u5F53\u4F5C\u6574\u4E2A\u5019\u9009\u5DF2\u901A\u8FC7`;
  return {
    allowed: true,
    draft: { scope, complete, passedEntries, pendingEntries, findings, summary, gatingMessage }
  };
}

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

// src/data/coverage-store.ts
var STORAGE_KEY = "load-timeline:coverage-review";
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}
function seedState() {
  return {
    candidates: clone(COVERAGE_SEED.candidates),
    resources: clone(COVERAGE_SEED.resources),
    observations: clone(COVERAGE_SEED.observations),
    reports: [],
    seq: {
      candidate: Math.max(0, ...COVERAGE_SEED.candidates.map((item) => item.id)),
      resource: Math.max(0, ...COVERAGE_SEED.resources.map((item) => item.id)),
      observation: Math.max(0, ...COVERAGE_SEED.observations.map((item) => item.id)),
      report: 0
    }
  };
}
function readStorage() {
  const fallback = seedState();
  if (typeof window === "undefined" || !window.localStorage) return fallback;
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
    return fallback;
  }
  try {
    const parsed = JSON.parse(raw);
    return {
      candidates: Array.isArray(parsed.candidates) ? parsed.candidates : fallback.candidates,
      resources: Array.isArray(parsed.resources) ? parsed.resources : fallback.resources,
      observations: Array.isArray(parsed.observations) ? parsed.observations : fallback.observations,
      reports: Array.isArray(parsed.reports) ? parsed.reports : [],
      seq: parsed.seq ?? fallback.seq
    };
  } catch {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fallback));
    return fallback;
  }
}
var cache = null;
function coverageState() {
  if (cache === null) cache = readStorage();
  return cache;
}
function persist(state) {
  cache = state;
  if (typeof window !== "undefined" && window.localStorage) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
}
function resetCoverage() {
  const fresh = seedState();
  persist(fresh);
  return fresh;
}
function nextId(kind) {
  const state = coverageState();
  state.seq[kind] += 1;
  persist(state);
  return state.seq[kind];
}

// src/api/coverage-service.ts
function listCandidates() {
  return [...coverageState().candidates].sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}
function getCandidate(candidateId) {
  return coverageState().candidates.find((item) => item.id === candidateId);
}
function resourcesOfCandidate(candidateId) {
  return coverageState().resources.filter((item) => item.candidateId === candidateId);
}
function observationsOfCandidate(candidateId) {
  return coverageState().observations.filter((item) => item.candidateId === candidateId).sort((a, b) => Date.parse(b.observedAt) - Date.parse(a.observedAt));
}
function entryStatesOfCandidate(candidateId) {
  return candidateEntryStates(coverageState().observations, candidateId);
}
function reportsOfCandidate(candidateId) {
  return coverageState().reports.filter((item) => item.candidateId === candidateId).sort((a, b) => Date.parse(b.generatedAt) - Date.parse(a.generatedAt));
}
function latestReport(candidateId) {
  return reportsOfCandidate(candidateId)[0];
}
function findResource(resourceId) {
  return coverageState().resources.find((item) => item.id === resourceId);
}
function carryOverForResource(resource) {
  const state = coverageState();
  return carryOverCheck(resource, state.candidates, state.resources, state.observations);
}
function createCandidate(values, resources) {
  const state = coverageState();
  const errors = [
    ...validateCandidate(values, state.candidates),
    ...validateResources(resources)
  ];
  if (errors.length) return { ok: false, message: `\u767B\u8BB0\u672A\u901A\u8FC7\uFF1A${errors.join("\u3001")}` };
  const candidate = {
    id: nextId("candidate"),
    buildId: values.buildId.trim(),
    version: values.version.trim(),
    createdAt: values.createdAt.trim(),
    note: values.note.trim()
  };
  const newResources = resources.map((row) => ({
    id: nextId("resource"),
    candidateId: candidate.id,
    entryKey: row.entryKey,
    path: row.path.trim(),
    contentHash: row.contentHash.trim(),
    kind: row.kind,
    bytes: row.bytes
  }));
  persist({
    ...state,
    candidates: [...state.candidates, candidate],
    resources: [...state.resources, ...newResources]
  });
  return { ok: true, message: `\u53D1\u5E03\u5019\u9009 ${candidate.buildId} \u5DF2\u767B\u8BB0\uFF0C\u542B ${newResources.length} \u4E2A\u6784\u5EFA\u4EA7\u7269`, data: candidate };
}
function createObservation(input) {
  const state = coverageState();
  const errors = validateObservation(input, state.resources);
  if (errors.length) return { ok: false, message: `\u91C7\u6837\u672A\u901A\u8FC7\uFF1A${errors.join("\u3001")}` };
  const observation = {
    id: nextId("observation"),
    candidateId: input.candidateId,
    entryKey: input.entryKey,
    observedAt: input.observedAt.trim(),
    browserProfile: input.browserProfile.trim(),
    operator: input.operator.trim(),
    requests: input.requests.map((record) => ({ ...record })),
    abnormal: input.abnormal,
    note: input.note.trim()
  };
  persist({ ...state, observations: [...state.observations, observation] });
  return {
    ok: true,
    message: `${ENTRY_BY_KEY[input.entryKey].name}\u91C7\u6837\u5DF2\u767B\u8BB0\uFF08\u89C2\u6D4B #${observation.id}\uFF09`,
    data: observation
  };
}
function blankRequests(candidateId, entryKey) {
  return resourcesOfCandidate(candidateId).map((resource) => ({
    resourceId: resource.id,
    requestCount: 0,
    executed: false
  }));
}
function generateReport(candidateId, generatedBy) {
  const state = coverageState();
  const candidate = state.candidates.find((item) => item.id === candidateId);
  if (!candidate) return { ok: false, message: `\u6CA1\u6709\u627E\u5230\u7F16\u53F7\u4E3A ${candidateId} \u7684\u53D1\u5E03\u5019\u9009` };
  const evaluation = evaluateReport(candidate, state.resources, state.observations);
  if (!evaluation.allowed || !evaluation.draft) {
    return { ok: false, message: evaluation.reason ?? "\u5F53\u524D\u6CA1\u6709\u4EFB\u4F55\u5165\u53E3\u5B8C\u6210\u9A8C\u8BC1\uFF0C\u4E0D\u80FD\u751F\u6210\u62A5\u544A" };
  }
  const previous = latestReport(candidateId) ?? null;
  const report = {
    id: nextId("report"),
    candidateId,
    generatedAt: (/* @__PURE__ */ new Date()).toISOString(),
    generatedBy: generatedBy.trim() || "\u503C\u73ED\u4EBA",
    scope: evaluation.draft.scope,
    complete: evaluation.draft.complete,
    passedEntries: evaluation.draft.passedEntries,
    pendingEntries: evaluation.draft.pendingEntries,
    summary: evaluation.draft.summary,
    findings: evaluation.draft.findings,
    gatingMessage: evaluation.draft.gatingMessage,
    supersedesReportId: previous?.id ?? null
  };
  persist({ ...state, reports: [...state.reports, report] });
  return {
    ok: true,
    message: report.complete ? `\u53CC\u5165\u53E3\u9F50\u5168\u62A5\u544A\u5DF2\u751F\u6210\uFF08\u62A5\u544A #${report.id}\uFF09\uFF0C\u53EF\u4F5C\u4E3A\u672C\u6B21\u6784\u5EFA\u7684\u5B8C\u6574\u53D1\u5E03\u4F9D\u636E` : `\u90E8\u5206\u5165\u53E3\u62A5\u544A\u5DF2\u751F\u6210\uFF08\u62A5\u544A #${report.id}\uFF09\uFF1A${report.gatingMessage}`,
    data: report
  };
}
function csvCell(value) {
  let text = value === null || value === void 0 ? "" : String(value);
  if (/^[=+@-]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
}
var FINDING_LABEL = {
  \u9996\u9875\u5DF2\u7528: "\u9996\u9875\u7528\u8FC7\u7684\u8D44\u6E90",
  \u70B9\u51FB\u540E\u6267\u884C: "\u4EC5\u56FE\u518C\u70B9\u51FB\u540E\u6267\u884C",
  \u672A\u83B7\u6267\u884C: "\u672A\u83B7\u5F97\u6267\u884C\u8D44\u6599"
};
function reportToCsv(report) {
  const state = coverageState();
  const candidate = state.candidates.find((item) => item.id === report.candidateId);
  const lines = [
    ["\u53D1\u5E03\u5019\u9009", candidate?.buildId ?? "", "\u7248\u672C", candidate?.version ?? ""].map(csvCell).join(","),
    ["\u62A5\u544A\u7F16\u53F7", `R-${report.id}`, "\u751F\u6210\u65F6\u523B", report.generatedAt].map(csvCell).join(","),
    ["\u8986\u76D6\u8303\u56F4", report.scope, "\u662F\u5426\u53CC\u5165\u53E3\u9F50\u5168", report.complete ? "\u662F" : "\u5426"].map(csvCell).join(","),
    ["\u5361\u53E3\u8BF4\u660E", report.gatingMessage].map(csvCell).join(","),
    "",
    ["\u8D44\u6E90ID", "\u6240\u5C5E\u5165\u53E3", "\u8D44\u6E90\u8DEF\u5F84", "\u7C7B\u578B", "\u5185\u5BB9\u54C8\u5E0C", "\u8986\u76D6\u5224\u65AD", "\u8BF7\u6C42\u603B\u6570", "\u6267\u884C\u5165\u53E3", "\u91C7\u6837\u4F9D\u636E"].map(csvCell).join(",")
  ];
  for (const finding of report.findings) {
    const evidence = finding.evidence.map((item) => `${ENTRY_BY_KEY[item.entryKey].name}/\u89C2\u6D4B#${item.observationId}/\u8BF7\u6C42${item.requestCount}\u6B21/${item.executed ? "\u5DF2\u6267\u884C" : "\u672A\u6267\u884C"}`).join("\uFF1B");
    lines.push(
      [
        finding.resourceId,
        ENTRY_BY_KEY[finding.entryKey].name,
        finding.path,
        finding.kind,
        finding.contentHash,
        FINDING_LABEL[finding.classification],
        finding.requestTotal,
        finding.executedBy.map((key) => ENTRY_BY_KEY[key].name).join("\u3001"),
        evidence
      ].map(csvCell).join(",")
    );
  }
  return {
    filename: `coverage-report-${candidate?.buildId ?? report.candidateId}-R${report.id}.csv`,
    content: `\uFEFF${lines.join("\n")}`
  };
}
function reportJson(report) {
  const state = coverageState();
  const candidate = state.candidates.find((item) => item.id === report.candidateId);
  const payload = {
    report,
    candidate,
    entryStates: entryStatesOfCandidate(report.candidateId).map((item) => ({
      entry: item.entry.name,
      status: item.status,
      totalSamples: item.totalSamples,
      abnormalSamples: item.abnormalSamples,
      latestObservationId: item.latest?.id ?? null
    }))
  };
  return {
    filename: `coverage-report-${candidate?.buildId ?? report.candidateId}-R${report.id}.json`,
    content: JSON.stringify(payload, null, 2)
  };
}
function triggerDownload(filename, content, mime) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}
function downloadReport(report, format) {
  const file = format === "csv" ? reportToCsv(report) : reportJson(report);
  triggerDownload(file.filename, file.content, format === "csv" ? "text/csv;charset=utf-8" : "application/json");
}
function resetAllCoverage() {
  resetCoverage();
}
export {
  ENTRIES,
  ENTRY_BY_KEY,
  blankRequests,
  carryOverForResource,
  createCandidate,
  createObservation,
  downloadReport,
  entryStatesOfCandidate,
  findResource,
  generateReport,
  getCandidate,
  latestObservation,
  latestReport,
  listCandidates,
  observationsOfCandidate,
  reportJson,
  reportToCsv,
  reportsOfCandidate,
  resetAllCoverage,
  resourcesOfCandidate
};
