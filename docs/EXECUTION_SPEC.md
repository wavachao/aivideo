# SceneSVG MVP AI Engineering Execution Spec

> 状态：Approved for implementation
> 版本：1.0
> 日期：2026-08-09
> 产品依据：`PRODUCT_SPEC.md`
> 实现计划：`docs/plans/README.md`

## 1. 文档目的

本文把产品设计转换为可由编码 Agent 执行的工程契约。它锁定 MVP 的技术选择、模块边界、公开接口、非功能要求、Git 流程、验证证据和完成定义。

本文不是愿望清单。未被本文或四份 implementation plan 定义的能力不得自行加入 MVP。

## 2. MVP 可交付结果

完成四个里程碑后，系统必须允许一个用户：

1. 输入 50–8,000 个字符的中文或英文脚本。
2. 获得 2–20 个通过 Schema 校验的分镜并确认顺序。
3. 从 12 个模板生成可编辑 SVG 场景。
4. 编辑文字、基础图形、层级、布局 token 和语义动画。
5. 在 9:16、16:9、1:1 三种 Composition 中预览确定性画面。
6. 上传旁白，绑定场景并显示字幕轨。
7. 保存版本，预览 AI 局部 patch 后应用或拒绝。
8. 导出 1080p MP4、WebM、PNG、静态单场景 SVG 和 Project JSON。
9. 在刷新、任务重试或渲染 Worker 重启后得到同一项目版本的相同结果。

## 3. 固定技术栈

| 领域 | 决定 | 约束 |
|---|---|---|
| Runtime | Node.js 24 LTS | `.nvmrc` 固定主次版本，CI 使用相同主版本 |
| Monorepo | pnpm workspaces + Turborepo | lockfile 必须提交，禁止 npm/yarn 混用 |
| 语言 | TypeScript | 全仓 strict，无业务层 `any` |
| Web | React 19 + Vite | 不在 MVP 引入 Next.js SSR |
| UI 状态 | Zustand + command history | Project document 与临时 UI state 分离 |
| Schema | Zod | 所有持久化、API 和模型输出经过同一 Schema 包 |
| API | Fastify | JSON REST，OpenAPI 从 route schema 生成 |
| 数据库 | PostgreSQL + Drizzle | Migration 进入版本控制 |
| 队列 | pg-boss | MVP 不增加 Redis 依赖 |
| 对象存储 | S3-compatible API | 本地开发使用 MinIO，测试使用内存 fake |
| SVG 安全 | DOMPurify + 自定义严格 allowlist | 客户端与服务端均校验 |
| 单元/集成测试 | Vitest | fake timers 只用于 UI，不用于 frame evaluator |
| E2E | Playwright | Chromium 必测；关键预览测试补 WebKit |
| 渲染 | Playwright Chromium + FFmpeg | 服务端为默认导出通路 |
| 可观测性 | OpenTelemetry API + 结构化日志 | 不记录用户完整内容 |

依赖安装时选择满足上述大版本的最新稳定小版本，并由 `pnpm-lock.yaml` 固定。若大版本变化，必须创建 ADR。

## 4. 仓库目标结构

```text
.
├── apps/
│   ├── web/                    # React 编辑器、预览和渲染页面
│   ├── api/                    # Fastify API、持久化和任务入口
│   └── render-worker/          # pg-boss 消费者、Chromium 与 FFmpeg
├── packages/
│   ├── schema/                 # Project/StoryPlan/Patch Zod schemas 与类型
│   ├── timeline/               # 确定性 frame evaluator
│   ├── svg-renderer/           # Evaluated Scene -> React SVG
│   ├── templates/              # 12 个场景模板与三画幅布局
│   ├── editor-store/           # Commands、undo/redo、selection
│   ├── ai-core/                # provider interface、prompt contract、patch validation
│   ├── asset-security/         # SVG allowlist、资源检查与哈希
│   └── test-fixtures/          # 非真实用户的标准项目与攻击样本
├── docs/
│   ├── decisions/              # ADR
│   ├── evidence/               # 手工验收证据说明，不提交大二进制
│   └── plans/                  # AI 可执行计划
├── infra/
│   ├── compose.yaml            # PostgreSQL 与 MinIO
│   └── render/                 # Worker 镜像与字体清单
└── .github/workflows/ci.yml
```

## 5. 核心领域契约

### 5.1 时间与坐标

- 所有持久化时间使用非负 frame 整数。
- Project 只有一个 `fps`，MVP 允许 24、25、30，默认 30。
- 场景的 `startFrame` 由 Composition 中顺序累加得到，不重复持久化。
- 坐标为 Composition 像素；模板布局使用归一化约束计算后落为像素。
- 旋转单位为度；透明度范围 `[0,1]`；颜色保存为 8 位 RGBA hex。

### 5.2 Schema 包公开接口

```ts
export const ProjectSchema: z.ZodType<Project>;
export const StoryPlanSchema: z.ZodType<StoryPlan>;
export const AiPatchSchema: z.ZodType<AiPatch>;
export const parseProject: (input: unknown) => Project;
export const migrateProject: (input: unknown) => Project;
```

`Project.schemaVersion` 首版为 `1`。未知更高版本返回 `SCHEMA_VERSION_UNSUPPORTED`，不尝试猜测兼容。

### 5.3 Timeline 包公开接口

```ts
export type EvaluateFrameInput = {
  project: Project;
  compositionId: string;
  frame: number;
};

export function evaluateFrame(input: EvaluateFrameInput): EvaluatedComposition;
export function interpolateTrack(track: AnimationTrack, frame: number): AnimatableValue;
export function sceneAtFrame(project: Project, compositionId: string, frame: number): SceneCursor;
```

要求：纯函数、相同输入深度相等、不得读取系统时间、DOM、网络或全局随机。

### 5.4 SVG Renderer 公开接口

```ts
export type SvgCompositionProps = {
  value: EvaluatedComposition;
  selectedNodeIds?: ReadonlySet<string>;
  mode: "editor" | "preview" | "export";
};

export function SvgComposition(props: SvgCompositionProps): React.ReactElement;
export function renderStaticSvg(value: EvaluatedComposition): string;
```

Renderer 只消费已验证、已求值的数据；不得实现动画插值或发起资源请求。

### 5.5 Editor Store 公开接口

```ts
export interface EditorCommand {
  readonly label: string;
  apply(project: Project): Project;
  invert(before: Project): EditorCommand;
}

export type EditorStore = {
  project: Project;
  selection: ReadonlySet<string>;
  execute(command: EditorCommand): void;
  undo(): void;
  redo(): void;
};
```

连续拖动在 pointer-up 时合并为一个 command。Undo/redo 不进入持久化 Project JSON。

### 5.6 AI Core 公开接口

```ts
export interface AiProvider {
  generateStoryPlan(input: StoryPlanRequest): Promise<unknown>;
  generateScene(input: SceneGenerationRequest): Promise<unknown>;
  generatePatch(input: PatchGenerationRequest): Promise<unknown>;
}

export function validatePatchScope(input: {
  project: Project;
  patch: AiPatch;
  allowedTargetIds: ReadonlySet<string>;
  baseRevision: number;
}): ValidatedPatch;
```

Provider 返回 `unknown`，调用方必须用 Schema 解析。模型不得返回自由 SVG。

### 5.7 API 错误格式

```json
{
  "error": {
    "code": "PROJECT_REVISION_CONFLICT",
    "message": "The project changed since this edit was prepared.",
    "requestId": "req_...",
    "details": {}
  }
}
```

MVP 稳定错误码至少包括：

- `VALIDATION_FAILED`
- `SCHEMA_VERSION_UNSUPPORTED`
- `PROJECT_NOT_FOUND`
- `PROJECT_REVISION_CONFLICT`
- `AI_OUTPUT_INVALID`
- `AI_PATCH_OUT_OF_SCOPE`
- `ASSET_REJECTED`
- `FONT_MISSING`
- `RENDER_PRECHECK_FAILED`
- `RENDER_CANCELLED`
- `RENDER_FAILED`

## 6. 数据与版本

- `projects` 保存当前 revision 指针和最小元数据。
- `project_revisions` 保存不可变 JSONB 快照、内容哈希和创建来源。
- 编辑保存使用乐观锁：请求携带 `baseRevision`，成功后 revision `+1`。
- RenderJob 必须引用不可变 `projectRevisionId`，不得读取“当前项目”。
- 资产按 SHA-256 去重；Project 只保存受控 asset ID，不保存任意远程 URL。
- 删除项目先软删除；对象存储清理由保留期任务处理。

## 7. 确定性渲染契约

1. `evaluateFrame()` 是预览和导出的唯一动画求值入口。
2. Render page 通过查询参数接收 `revisionId`、`compositionId` 和 `frame`。
3. 页面只有在 Schema、字体、资产和 SVG DOM 全部就绪后设置 `window.__SCENESVG_FRAME_READY__ = true`。
4. Worker 等待 ready flag，超时返回稳定错误码，不截图半成品。
5. 所有字体由版本化 manifest 加载；禁止导出时访问公共字体 CDN。
6. FFmpeg 配置、浏览器版本、字体哈希和 engine version 写入 artifact metadata。
7. 同一 fixture 重复渲染的首、中、尾帧像素差必须低于批准阈值。

## 8. 安全契约

- SVG 上传上限：原始 2MB、清洗后 10,000 DOM nodes、最大嵌套深度 64、单 path `d` 长度 200,000。
- 允许标签仅限：`svg,g,defs,path,rect,circle,ellipse,line,polyline,polygon,text,tspan,linearGradient,radialGradient,stop,clipPath,mask,filter,feGaussianBlur,feColorMatrix`。
- 明确拒绝：`script,foreignObject,iframe,image,use,style,a,animate,set` 以及所有 `on*` 属性。
- `href`、`xlink:href`、CSS `url()` 和非本地 fragment 引用全部拒绝。
- AI patch 不能修改锁定节点，不能新增远程资产，不能超出 `allowedTargetIds`。
- 分享、训练 opt-in、团队权限不进入 MVP 实现；不得提前创建宽松占位接口。

## 9. Git 与执行协议

### 9.1 分支模型

- `main`：已验证、可演示。
- `codex/m01-foundation`
- `codex/m02-editor`
- `codex/m03-ai-persistence`
- `codex/m04-render-hardening`

每个里程碑从最新 `main` 创建 worktree。里程碑内部每个 Task 一个提交；通过里程碑门后再合并。

### 9.2 每个 Task 的固定循环

```text
read task → inspect repository → write failing test → prove failure
→ minimal implementation → focused test → package tests
→ typecheck + lint → inspect diff → focused git add → commit
```

### 9.3 禁止事项

- 禁止在测试失败时继续下一个 Task。
- 禁止把 lint/type 错误称为“已有问题”而忽略，除非基线证据证明且记录 follow-up。
- 禁止在计划之外修改公共接口。
- 禁止空实现、待办占位标记、假测试、跳过测试和只断言“不抛错”。
- 禁止在应用代码中根据测试环境改变业务行为。

## 10. CI 质量门

每个 PR 必须按顺序通过：

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
pnpm test:e2e
pnpm test:security
```

渲染相关 PR 额外执行：

```bash
pnpm test:render
pnpm test:visual
```

CI 不允许 `continue-on-error`。测试覆盖率底线：核心包 statements/branches/functions/lines 均不低于 90%；应用包均不低于 75%。覆盖率只是底线，不能替代行为测试。

## 11. 里程碑完成定义

### M01 Foundation & Scene Engine

- 仓库可安装、构建、测试。
- Schema、迁移、frame evaluator、SVG renderer 和 3 个基础模板完成。
- 标准 Project JSON 在 Node 与浏览器产生一致求值结果。

### M02 Editor

- 用户能新建项目、选择场景、编辑文字与变换、undo/redo、操作动画块。
- 3 个比例可以预览，桌面与平板布局通过视觉测试。
- 自动保存 fake API 与冲突 UI 可测。

### M03 AI & Persistence

- PostgreSQL revision、资产存储、StoryPlan、Scene generation 和局部 patch 完成。
- Fake provider 支持完全离线 E2E；真实 provider 仅通过 adapter 注入。
- 恶意 SVG 和越界 patch 有拒绝证据。

### M04 Render & Hardening

- MP4/WebM/PNG/SVG/JSON 导出完成。
- 字体、资产、音频、取消、重试、Worker 恢复和错误提示通过测试。
- 10 个标准项目通过 E2E、视觉回归、安全和性能门。

## 12. 最终验收证据

最终 PR 必须附：

- `git log --oneline --decorate` 显示计划中的 Task 提交。
- CI 全部命令及退出码。
- 10 个 fixture 的项目 JSON 校验报告。
- 三比例桌面截图和至少一张窄屏截图。
- 首/中/尾帧视觉差异报告。
- 30 秒 1080p MP4 的 ffprobe JSON。
- SVG 攻击样本拒绝报告。
- AI patch 越权和 revision conflict 测试报告。
- 已知限制列表；不得把未完成要求藏在该列表中。

## 13. 需求追踪

| Product Spec | Implementation owner | Plan |
|---|---|---|
| FR-01 项目与分镜 | schema、ai-core、api | M01、M03 |
| FR-02 12 个模板 | templates | M01、M02 |
| FR-03 画布编辑 | svg-renderer、editor-store、web | M01、M02 |
| FR-04 动画 | timeline、web | M01、M02 |
| FR-05 音频与字幕 | schema、web、render-worker | M02、M04 |
| FR-06 品牌套件 | schema、templates、web | M01、M02 |
| FR-07 多比例重排 | templates、web | M01、M02 |
| FR-08 导出 | render-worker、api | M04 |
| FR-09 版本与恢复 | editor-store、api | M02、M03 |

## 14. 变更控制

- 修正文案或补充测试细节：直接修改计划并以 `docs` commit 记录。
- 改公共接口、Schema、技术栈、安全白名单或 MVP 范围：新增 ADR，列出 Context、Options、Decision、Consequences，并等待用户批准。
- 用户批准的产品变更必须先更新 Product Spec，再更新本文件、追踪表和具体 Plan，最后才写代码。
