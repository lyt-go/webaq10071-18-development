# 复核脚本

本目录不属于前端运行单元，只用于验证「双入口发布浏览器执行覆盖复核」的规则与真机行为。
脚本与被测前端源码分目录存放，转译产物（`.mjs`）由 esbuild 从 `../frontend/src` 生成，可随时重建。

## 文件

| 文件 | 作用 |
| --- | --- |
| `coverage-rules.test.mjs` | 领域纯规则复核（零下载、卡口、哈希领用、补测留痕、三分法），node 直跑 |
| `coverage-service.test.mjs` | 服务层端到端复核（localStorage 桩、落盘、报告生成卡口、CSV/JSON 导出） |
| `coverage.mjs` / `coverage-seed.mjs` / `coverage-service.mjs` | esbuild 转译产物，供上面两个脚本 import |
| `browser-harness/static-server.mjs` | 托管 `frontend/dist` 的最小静态服务器（history 路径回退 index.html） |
| `browser-harness/e2e-coverage.mjs` | Playwright 冷浏览器真机复核 |

## 重新生成转译产物

```bash
cd frontend
npx esbuild src/domain/coverage.ts      --bundle --format=esm --outfile=../verify/coverage.mjs        --platform=node
npx esbuild src/data/coverage-seed.ts   --bundle --format=esm --outfile=../verify/coverage-seed.mjs   --platform=node
npx esbuild src/api/coverage-service.ts --bundle --format=esm --outfile=../verify/coverage-service.mjs --platform=node
```

## node 复核

```bash
cd verify
node coverage-rules.test.mjs
node coverage-service.test.mjs
```

## 真机复核（Playwright + Chromium）

浏览器二进制通过 `npx playwright install chromium` 安装，路径由 `PLAYWRIGHT_BROWSERS_PATH` 指定。

```bash
cd frontend && npm run build
cd ../verify/browser-harness
node static-server.mjs ../../frontend/dist 8123 &
PLAYWRIGHT_BROWSERS_PATH=<浏览器缓存目录> node e2e-coverage.mjs
```

真机断言要点：

- 冷开工作台：应用脚本/样式各下载一次，`profile-*.js` 与 `desk.html` 下载数为零。
- 图册初开：剖面分包尚未下载；点击「查看沿线剖面」后该分包恰好下载一次（HTTP 200）并渲染三段剖面。
- 复核页：入口待核/已验证状态、零下载核对、违规采样拦截、补测后判断更新、报告卡口与 CSV 导出。
