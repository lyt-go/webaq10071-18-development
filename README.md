# 加载时序图

登记页面加载时序剖面，记录首次加载至交互就绪的完整资源序列。

界面使用 Vue 3 + Vite + TypeScript。业务数据由
`frontend/src/data/` 下的本地数据层提供：首次打开用示例数据播种，之后的登记、筛选与状态流转
结果都持久化在浏览器 `localStorage` 里，刷新或重开浏览器都还在。dev server 已关掉自动打开页面，
启动后按终端打印的地址手工打开。

## 目录结构

```text
.
├── frontend/                 Vue 3 + Vite + TypeScript 前端（唯一运行单元）
│   ├── src/views/WorkbenchView.vue|tsx  全部模块共享工作台
│   ├── src/views/CoverageReviewView.vue 双入口发布浏览器执行覆盖复核
│   ├── src/domain/           每个模块独立数据计算与状态逻辑
│   │   └── coverage.ts       双入口覆盖规则（纯函数，不依赖 DOM/localStorage）
│   ├── src/api/local-service.ts   本地数据服务：列表、筛选、动作流转、导出
│   ├── src/api/coverage-service.ts 覆盖复核服务：候选/采样/报告卡口/导出
│   ├── src/data/             模块元数据 / 示例数据 / localStorage 持久化
│   │   ├── coverage-seed.ts  两个发布候选与冷浏览器采样示例
│   │   └── coverage-store.ts 覆盖复核独立存储键 load-timeline:coverage-review
│   └── vite.config.ts        dev server 配置（open: false，无 /api 代理）
├── verify/                   脱离浏览器的规则复核与 Playwright 真机复核（非运行单元）
├── .gitignore
└── docker-compose.yml
```

## 启动

```bash
cd frontend
npm ci
npm run dev
```

前端默认监听 `http://127.0.0.1:5173/`，dev server 不会自动打开浏览器，需要自己访问。

生产构建：

```bash
cd frontend
npm run build
```

## 业务模块

| 模块 | 目录 | 业务对象 | 主要字段 |
| --- | --- | --- | --- |
| 加载序列 | `timeline` | 加载序列 | 页面路径、起始时刻、就绪时刻 |
| DNS解析 | `dns` | DNS解析 | 解析域名、解析耗时、返回地址 |
| TCP连接 | `tcp` | TCP连接 | 目标地址、握手耗时、复用标记 |
| TLS握手 | `ssl` | TLS握手 | 证书域名、协议版本、握手耗时 |
| 首字节时间 | `ttfb` | 首字节时间 | 请求URL、TTFB毫秒、服务响应 |
| 首次绘制 | `fcp` | 首次绘制 | 绘制元素、绘制时刻、屏幕占比 |
| 最大绘制 | `lcp` | 最大绘制 | 元素标签、呈现时刻、加载来源 |
| 首次输入 | `fid` | 首次输入 | 事件类型、输入延迟、处理耗时 |
| 交互就绪 | `tti` | 交互就绪 | 就绪时刻、长任务数、阻塞因素 |
| 慢资源 | `slow` | 慢资源 | 资源路径、加载耗时、阻塞影响 |
| 加载优先级 | `priority` | 加载优先级 | 资源路径、请求优先级、获取次序 |
| 阻塞清单 | `block` | 阻塞清单 | 阻塞资源、阻塞类型、阻塞时长 |
| 渲染阶段 | `render` | 渲染阶段 | 阶段名称、开始时刻、结束时刻 |
| 内存回收 | `gc` | 内存回收 | 回收类型、回收时刻、释放体积 |
| 事件处理 | `event` | 事件处理 | 事件类型、捕获时间、处理耗时 |
| 聚合分析 | `summary` | 聚合分析 | 页面路径、采样次数、中位耗时 |
| 阈值监控 | `threshold` | 阈值监控 | 指标名称、预设阈值、达标判定 |
| 导出报告 | `export` | 导出报告 | 报告格式、覆盖日期、生成时刻 |

## 约定

- 所有模块共享 `frontend/src/views/WorkbenchView.vue|tsx`，读写统一走
  `frontend/src/api/local-service.ts`。
- 字段、状态、动作与流转目标集中在 `frontend/src/data/modules.ts`；示例数据在
  `frontend/src/data/seed.ts`。
- 状态流转由 `local-service.ts` 统一落盘，模块级字段校验和动作规则在
  `frontend/src/domain/<模块>.ts`，共享页面不写业务判断。
- 想回到初始数据：清掉浏览器里 `load-timeline:entries` 这一项，或调用 `resetModule(模块)`。

## 双入口发布浏览器执行覆盖复核

入口在侧栏「双入口覆盖复核」（路由 `/coverage`），用于核对同一次构建在两个发布入口的真实浏览器执行情况：

- **工作台冷开（workbench）**：冷浏览器打开工作台首页，只执行应用脚本；剖面分包（`profile-*.js`）
  的实际下载数必须为零，零下载会作为显式记录保留、可逐条核对。
- **图册·沿线剖面（atlas）**：进入 `desk.html` 后点击「查看沿线剖面」，才会动态下载并执行剖面分包。

核心规则（全部在 `src/domain/coverage.ts` 纯函数里，可脱离浏览器复核）：

1. **同一次构建归属**：覆盖结论按发布候选（构建编号）隔离，报告只在同一候选内汇总。
2. **三类覆盖判断**：首页用过的资源、仅图册点击后执行的资源、未获得执行资料的资源。
3. **请求与执行分开核对**：每条证据分别记录请求次数与是否执行，零下载显式记 0。
4. **跨版本领用卡口**：同名分包按内容哈希识别；哈希不一致（同名但内容已变）禁止领用前一版的已执行结论。
5. **报告卡口**：零入口验证时不能生成报告；只核过首页时只能出「工作台复核（仅首页）」，
   明确标注哪个入口已验证、哪个仍待核，不能当作整个候选已通过；两入口齐全后才能出完整报告，
   新报告会注明替代的上一版。
6. **补测留痕**：异常采样保留原记录，补测后按最新观测更新判断，历史观测仍可查。

覆盖复核数据独立存放在 `load-timeline:coverage-review`，与时序工作台的 `load-timeline:entries` 互不影响。

### 复核方式

```bash
# 1) 领域规则 + 服务层（node 直跑，localStorage 已用桩替代）
cd verify && node coverage-rules.test.mjs && node coverage-service.test.mjs

# 2) 真机复核（先构建，再起静态服务器，最后跑 Playwright）
cd frontend && npm run build
cd ../verify/browser-harness
node static-server.mjs ../../frontend/dist 8123 &
PLAYWRIGHT_BROWSERS_PATH=<浏览器缓存目录> node e2e-coverage.mjs
```

真机复核会真实断言：冷开工作台 `profile-*.js` 下载数为零；图册点击后该分包恰好下载一次并渲染；
复核页的零下载核对、违规拦截、补测更新、报告卡口与 CSV 导出均符合预期。
