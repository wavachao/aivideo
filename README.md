<div align="center">

# SceneSVG

**把脚本变成可审阅、可编辑、可复现的矢量信息视频。**

SceneSVG 是一个 SVG-first 的 AI 视频工作台。它让模型负责叙事与内容选择，
让经过校验的 Scene Graph、语义模板和确定性渲染系统守住画面质量。

[![CI](https://github.com/wavachao/aivideo/actions/workflows/ci.yml/badge.svg)](https://github.com/wavachao/aivideo/actions/workflows/ci.yml)
![Node](https://img.shields.io/badge/Node.js-24-339933?logo=nodedotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![pnpm](https://img.shields.io/badge/pnpm-11.20-F69220?logo=pnpm&logoColor=white)
![Status](https://img.shields.io/badge/status-MVP%20P0-success)

[快速开始](#快速开始) · [生成完整视频](#生成带配音的完整视频) · [架构](#架构) · [质量验证](#质量验证) · [产品规格](PRODUCT_SPEC.md)

</div>

> **项目状态：** MVP P0 已完成。四个里程碑、24 个工程任务以及发布验收门均已落地；当前版本适合本地体验、工程验证和二次开发，生产部署边界见[已知限制](#已知限制)。

## 为什么是 SceneSVG

多数生成式视频工具把成片当作最终答案：一个数字改变、一个标题写错，往往意味着整段重生成。SceneSVG 把视频拆成可治理的结构化资产：

| 传统生成式视频                     | SceneSVG                                           |
| ---------------------------------- | -------------------------------------------------- |
| 输出像素结果，局部修改成本高       | Scene Graph 是业务真源，文字、图形和动画可逐层编辑 |
| 模型自由生成布局，质量和风格易漂移 | 模型只选择受控模板并填写经过 Schema 校验的 slot    |
| 预览与导出可能走不同逻辑           | 预览和导出共用同一个 frame evaluator               |
| 长旁白容易被截断或与画面错位       | 逐场景生成配音，按真实音频时长同步延长画面         |
| 模型输出的主动内容可能带来安全风险 | 不执行模型生成的 SVG、HTML、CSS 或 JavaScript      |

## 核心能力

- 从 50–8,000 字符的脚本生成 2–20 个结构化分镜。
- 提供 12 种语义模板，分别适配 9:16、16:9 和 1:1 画幅。
- 编辑文字、图形、图层、布局、音频、字幕和语义动画。
- 支持撤销/重做、场景排序、比例切换、局部 AI 修改与版本冲突提示。
- 导出 Project JSON、静态安全 SVG、PNG，以及服务端 MP4/WebM 渲染任务。
- 使用严格 SVG 白名单、受控资产引用和 revision-safe AI patch 保护项目边界。
- 预览和导出共用纯函数 frame evaluator，保证相同项目版本产生相同画面。
- 可从真实 AI 分镜逐场景生成中文旁白，并导出带音轨的 H.264 MP4。
- AI 通过 Provider 接口接入；DeepSeek 只是示例配置，可切换任意兼容 Chat Completions JSON 模式的模型与服务地址。
- 提供 15 秒至 5 分钟的受控时长档位；旁白超出计划时会延长场景，不截断语句。

## 产品界面

桌面编辑器由场景导航、SVG 画布、属性面板和时间轴组成；窄屏模式保留预览、文案调整、场景排序和导出流程。

Playwright 发布验收会生成桌面与窄屏截图。测试产物不会进入 Git；新克隆仓库运行 E2E 测试后，可在 `test-results/web/` 查看界面证据。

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
git clone git@github.com:wavachao/aivideo.git
cd aivideo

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

## 生成带配音的完整视频

### 1. 安装媒体工具

完整生成需要 Chromium、FFmpeg、ffprobe 和一个语音 Provider。当前仓库内置 `edge-tts` 命令适配器，适合本地开发与验收：

```bash
pnpm exec playwright install chromium
pipx install edge-tts==7.2.8

ffmpeg -version
ffprobe -version
edge-tts --version
```

`edge-tts` 无需 API Key，但仓库不对其生产或商业授权作保证。正式发布前请完成许可证审查，或实现同一 `SpeechProvider` 接口接入已获授权的本地/云端语音服务。

### 2. 配置模型

复制环境变量模板，并只在本机 `.env` 中填写密钥：

```bash
cp .env.example .env
```

DeepSeek 示例：

```dotenv
AI_PROVIDER=openai-compatible
AI_BASE_URL=https://api.deepseek.com
AI_MODEL=deepseek-v4-flash
AI_API_KEY=在本机填写新密钥

SPEECH_PROVIDER=edge-command
SPEECH_COMMAND=edge-tts
SPEECH_VOICE=zh-CN-XiaoxiaoNeural
```

切换其他模型时，只需更改 `AI_BASE_URL`、`AI_MODEL` 和对应的 `AI_API_KEY`。兼容层使用标准 Chat Completions、JSON Object 输出，不发送 DeepSeek 专属参数。原生 Claude/Gemini 等不同协议可通过新增 `AiProvider` 适配器接入，不需要改故事、场景或渲染链路。

密钥只在服务端进程内进入 `Authorization` 请求头，不写入 Project JSON、浏览器状态、报告或日志。不要把真实密钥提交到 Git、粘贴到 Issue 或聊天记录；一旦暴露应立即吊销并轮换。

### 3. 一条命令生成

仓库提供了一份中文演示脚本：

```bash
pnpm video:generate -- \
  --script examples/scenesvg-demo.zh-CN.txt \
  --output artifacts/generated-video \
  --duration 30 \
  --ratio 16:9 \
  --style editorial \
  --brand midnight
```

`--duration` 接受 1–300 秒；Web 界面提供 15、30、60、90 秒以及 2、3、5 分钟档位。

常用参数：

| 参数            | 可选值 / 示例                  | 默认值                      | 说明                          |
| --------------- | ------------------------------ | --------------------------- | ----------------------------- |
| `--script`      | 文本文件路径                   | 必填                        | 50–8,000 字符的中文或英文脚本 |
| `--output`      | `artifacts/my-video`           | `artifacts/generated-video` | 输出目录                      |
| `--duration`    | `1`–`300`                      | `30`                        | 目标秒数；配音更长时自动延长  |
| `--ratio`       | `16:9`、`9:16`、`1:1`          | `16:9`                      | 成片画幅                      |
| `--style`       | `editorial`、`minimal`、`bold` | `editorial`                 | 视觉方向                      |
| `--brand`       | `paper`、`midnight`、`cobalt`  | `midnight`                  | 品牌 token 预设               |
| `--speech-rate` | `+8%`、`-5%`                   | `+0%`                       | 旁白语速                      |
| `--language`    | `zh-CN`、`en-US`               | `zh-CN`                     | 分镜和语音语言                |

命令完成后会得到：

| 文件                    | 用途                                   |
| ----------------------- | -------------------------------------- |
| `video.mp4`             | 带中文旁白的最终 H.264/AAC 成片        |
| `narration.wav`         | 按场景补齐并拼接的完整旁白             |
| `story-plan.json`       | 经过 Schema 校验并归一化时长的故事结构 |
| `project.json`          | 最终 Project Scene Graph 业务真源      |
| `evidence/first.png` 等 | 首、中、尾帧验收证据                   |
| `report.json`           | 帧数、媒体探测结果和视频 SHA-256       |

生成流程为：真实模型 JSON → StoryPlan 校验 → 逐场景安全模板 → 逐场景配音与时长探测 → 共享 frame evaluator → Chromium 截帧 → FFmpeg 编码 → ffprobe 验收。模型输出的 SVG、HTML、CSS 或 JavaScript 始终不会被执行。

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
- 真实媒体链路：中文 TTS、Chromium 和 FFmpeg 无媒体 mock 验收通过；生成 1920×1080、30 fps、234 帧、7.8 秒的 H.264/AAC MP4，首中尾帧哈希互不相同。该测试使用确定性故事 Provider 隔离媒体边界；真实远端模型仍需本机密钥执行上面的命令。
- 视觉：10 个 fixture × 5 个检查点，共 50 个批准像素哈希；566 个节点边界独立检查。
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
- [`docs/evidence/real-deepseek-video.md`](docs/evidence/real-deepseek-video.md)：真实 DeepSeek、中文配音与完整 MP4 的无 mock 验收证据。
- [`docs/evidence/known-limitations.md`](docs/evidence/known-limitations.md)：MVP 已知限制和明确非目标。
- [`docs/follow-ups.md`](docs/follow-ups.md)：不阻塞发布的后续优化项。
- [`AGENTS.md`](AGENTS.md)：贡献者和编码 Agent 必须遵守的协作契约。

## 已知限制

- 静态 SVG 导出不携带 CSS/JavaScript 运行时动画。
- Lottie、批量变量视频、评论、团队协作和公开 API 属于 P1/P2。
- 手机端不提供完整时间轴编辑器。
- 生产部署、认证、公网对象存储和同源网关配置由部署环境负责。
- Web 生产主包当前约为 598 kB，代码拆分已记录为 Post-MVP 优化项。

## 常见问题

<details>
<summary><strong>为什么生成 30 秒目标，最后的视频可能更长？</strong></summary>

SceneSVG 不会为了命中目标秒数而截断旁白。系统会探测每个语音片段的真实时长，并同步延长对应场景，因此最终时长可能超过目标值。

</details>

<details>
<summary><strong>只能使用 DeepSeek 吗？</strong></summary>

不是。DeepSeek 只是 `.env.example` 中的示例。任何兼容 Chat Completions JSON 输出的服务都可以通过 `AI_BASE_URL`、`AI_MODEL` 和 `AI_API_KEY` 配置；不同协议通过 `AiProvider` 接口扩展。

</details>

<details>
<summary><strong>为什么视频生成时 Chromium 无法启动？</strong></summary>

先执行 `pnpm exec playwright install chromium`。Linux 容器还需要 Playwright 所需的系统库，并且必须允许 Chromium 启动和本地临时文件写入。

</details>

<details>
<summary><strong>为什么 `edge-tts` 找不到？</strong></summary>

确认命令已安装并可通过 `edge-tts --version` 运行；如果它不在默认 `PATH`，请在 `.env` 中把 `SPEECH_COMMAND` 设置为绝对路径。

</details>

## 贡献约定

开发前必须完整阅读 `AGENTS.md`、Product Spec、Execution Spec 和当前里程碑计划。行为变更遵循 TDD；一个 Task 对应一个可独立审阅的提交；禁止把未验证的完成声明写入文档。

提交格式：

```text
<feat|fix|test|refactor|docs|chore>(<scope>): <imperative summary>
```

## License

本仓库当前未声明开源许可证。未经权利人明确授权，不授予复制、修改、分发或商业使用许可。
