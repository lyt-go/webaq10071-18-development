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
function shortHash(hash) {
  return hash.length > 14 ? `${hash.slice(0, 11)}\u2026` : hash;
}
export {
  ENTRIES,
  ENTRY_BY_KEY,
  ENTRY_STATUS_ABNORMAL,
  ENTRY_STATUS_PENDING,
  ENTRY_STATUS_VERIFIED,
  FINDING_CLICK_EXECUTED,
  FINDING_HOMEPAGE_USED,
  FINDING_NOT_EXECUTED,
  RESOURCE_KINDS,
  buildFindings,
  candidateEntryStates,
  carryOverCheck,
  entryState,
  evaluateReport,
  latestObservation,
  observationsOfEntry,
  shortHash,
  validateCandidate,
  validateObservation,
  validateResources
};
