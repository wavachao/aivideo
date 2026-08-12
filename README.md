# SceneSVG

AI 驱动的结构化 SVG 信息视频工作台。SceneSVG 将中文或英文内容转换为可审阅的分镜和可逐层编辑的矢量场景，并通过同一套逐帧求值逻辑完成实时预览与确定性导出。

> 当前版本：MVP P0 已完成，四个里程碑、24 个工程任务和发布验收门禁均已通过。

## 核心能力

- 从 50–8,000 字符的脚本生成 2–20 个结构化分镜。
- 提供 12 种语义模板，分别适配 9:16、16:9 和 1:1 画幅。
- 编辑文字、图形、图层、布局、音频、字幕和语义动画。
- 支持撤销/重做、场景排序、比例切换、局部 AI 修改与版本冲突提示。
- 导出 Project JSON、静态安全 SVG、PNG，以及服务端 MP4/WebM 渲染任务。
- 使用严格 SVG 白名单、受控资产引用和 revision-safe AI patch 保护项目边界。
- 预览和导出共用纯函数 frame evaluator，保证相同项目版本产生相同画面。

## 产品界面

桌面编辑器由场景导航、SVG 画布、属性面板和时间轴组成；窄屏模式保留预览、文案调整、场景排序和导出流程。

Playwright 发布验收会生成桌面与窄屏截图：`test-results/web/m04-export-desktop.png` 和 `test-results/web/m04-export-narrow.png`。测试产物不会进入 Git；新克隆仓库需先运行 E2E 测试。

## 快速开始

### 环境要求

- Node.js `24.x`（由 `.nvmrc` 固定）
- pnpm `11.20.0`
- Linux、macOS 或 WSL2

完整服务端集成和视频渲染还需要：

- PostgreSQL 16+
- Docker Compose（本地 PostgreSQL/MinIO）
- Chromium、FFmpeg 和 ffprobe

### 启动本地编辑器

```bash
git clone <repository-url> scenesvg
cd scenesvg

nvm use
corepack enable
pnpm install --frozen-lockfile

pnpm --filter @scenesvg/web dev --host 127.0.0.1
```

打开 [http://127.0.0.1:5173](http://127.0.0.1:5173)。

本地编辑器可直接体验项目创建、分镜、场景编辑、动画预览和 JSON/SVG/PNG 导出。按 `Ctrl+C` 停止开发服务器。

### 预览生产构建

```bash
pnpm build
pnpm --filter @scenesvg/web exec vite preview --host 127.0.0.1
```

打开 [http://127.0.0.1:4173](http://127.0.0.1:4173)。

## 服务端开发

API 使用 PostgreSQL 保存不可变项目 revision，并通过 S3-compatible MinIO 保存受控资产。启动依赖服务：

```bash
cp .env.example .env
docker compose -f infra/compose.yaml up -d

psql postgresql://scenesvg:scenesvg@127.0.0.1:5432/scenesvg \
  -v ON_ERROR_STOP=1 \
  -f apps/api/src/db/migrations/0001_projects.sql \
  -f apps/api/src/db/migrations/0002_render_jobs.sql

pnpm build
node --env-file=.env apps/api/dist/server.js
```

API 默认监听 `http://127.0.0.1:3001`：

```bash
curl http://127.0.0.1:3001/health/live
curl http://127.0.0.1:3001/health/ready
```

停止依赖服务：

```bash
docker compose -f infra/compose.yaml down
```

当前仓库将浏览器编辑器作为默认本地入口。生产部署需要在同源网关下转发 `/v1` 至 API，并独立运行 render worker；部署编排、身份认证和公网托管不属于 P0 范围。

## 架构

```mermaid
flowchart LR
    U["User script"] --> SP["Story plan"]
    SP --> SG["Project Scene Graph"]
    SG --> FE["Frame evaluator"]
    FE --> SVG["Safe SVG renderer"]
    SVG --> P["Editor preview"]
    SVG --> C["Chromium capture"]
    C --> FF["FFmpeg encode"]
    FF --> V["MP4 / WebM artifact"]
```

Project Scene Graph 是唯一业务真源；SVG、缩略图和视频均为派生产物。

| 模块                      | 职责                                                   |
| ------------------------- | ------------------------------------------------------ |
| `apps/web`                | React 编辑器、分镜、预览、导出 UI 和 render frame 页面 |
| `apps/api`                | Fastify API、项目 revision、资产入口和 RenderJob       |
| `apps/render-worker`      | pg-boss 消费、Chromium 截帧、FFmpeg 编码和恢复清理     |
| `packages/schema`         | Project、StoryPlan、AiPatch 的 Zod 契约和迁移          |
| `packages/timeline`       | 纯函数、整数 frame 的确定性动画求值                    |
| `packages/svg-renderer`   | 已验证场景到 React SVG/静态 SVG 的安全渲染             |
| `packages/templates`      | 12 种模板和三种画幅的独立布局规则                      |
| `packages/editor-store`   | Commands、selection、undo/redo                         |
| `packages/ai-core`        | Provider 接口、结构化生成、patch 范围校验              |
| `packages/asset-security` | SVG 白名单、限制检查、清洗与内容哈希                   |

## 质量验证

基础门禁：

```bash
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

发布门禁：

```bash
pnpm test:e2e
pnpm test:security
pnpm test:render
pnpm test:visual
pnpm test:performance
pnpm verify:release
```

最终 M04 验收结果：

- Playwright：11/11，覆盖 Chromium 主流程和 WebKit 关键预览。
- 安全：10 个恶意 SVG HTTP 上传全部拒绝；AI stale revision、越界 target 和 root tamper 全部拒绝。
- 渲染：21 个 worker 集成测试及 2 个发布渲染测试通过。
- 视觉：10 个 fixture × 5 个检查点，共 50 个批准像素哈希；311 个节点边界独立检查。
- 性能：20 场景、150 节点、1,800 帧播放、100 个并发批次 API 请求和 60 秒 1080p H.264 实测通过预算。
- 发布证据校验：`RELEASE_ACCEPTED fixtures=10 evidence=18`。

完整实测环境、命令和数值见 [`docs/evidence/m04-release.md`](docs/evidence/m04-release.md)。

## 安全原则

- AI 和外部输入均以 `unknown` 进入边界，并通过 Zod Schema 校验。
- 不执行或直接插入模型输出的 SVG、HTML、CSS 或 JavaScript。
- SVG 上传采用标签和属性白名单，拒绝脚本、事件属性、`foreignObject`、外部 URL 与 CSS `url()`。
- AI patch 必须匹配 `baseRevision`、允许的 `targetIds` 和锁定状态。
- 资产经服务端类型、大小和内容哈希检查后才能进入项目。
- 日志不得包含完整脚本、SVG、音频、授权头或签名 URL。

## 文档

- [`PRODUCT_SPEC.md`](PRODUCT_SPEC.md)：产品定位、P0 范围和架构设计基线。
- [`docs/EXECUTION_SPEC.md`](docs/EXECUTION_SPEC.md)：固定技术栈、公开契约和工程完成标准。
- [`docs/plans/README.md`](docs/plans/README.md)：四个里程碑、24 个任务的实施计划。
- [`docs/evidence/m04-release.md`](docs/evidence/m04-release.md)：最终发布验收证据。
- [`docs/evidence/known-limitations.md`](docs/evidence/known-limitations.md)：MVP 已知限制和明确非目标。
- [`docs/follow-ups.md`](docs/follow-ups.md)：不阻塞发布的后续优化项。
- [`AGENTS.md`](AGENTS.md)：贡献者和编码 Agent 必须遵守的协作契约。

## 已知限制

- 静态 SVG 导出不携带 CSS/JavaScript 运行时动画。
- Lottie、批量变量视频、评论、团队协作和公开 API 属于 P1/P2。
- 手机端不提供完整时间轴编辑器。
- 生产部署、认证、公网对象存储和同源网关配置由部署环境负责。
- Web 生产主包当前为 593.83 kB，代码拆分已记录为 Post-MVP 优化项。

## 贡献约定

开发前必须完整阅读 `AGENTS.md`、Product Spec、Execution Spec 和当前里程碑计划。行为变更遵循 TDD；一个 Task 对应一个可独立审阅的提交；禁止把未验证的完成声明写入文档。

提交格式：

```text
<feat|fix|test|refactor|docs|chore>(<scope>): <imperative summary>
```

## License

本仓库当前未声明开源许可证。未经权利人明确授权，不授予复制、修改、分发或商业使用许可。
