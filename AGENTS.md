# SceneSVG Agent Contract

本文件适用于整个仓库。开始任何实现前，Agent 必须完整阅读：

1. `PRODUCT_SPEC.md`
2. `docs/EXECUTION_SPEC.md`
3. 当前里程碑对应的 `docs/plans/*.md`

## 1. 工作边界

- 不实现 Product Spec 明确列为 P1、P2 或非目标的能力。
- 不把模型输出的 SVG、HTML、CSS 或 JavaScript 直接执行或插入页面。
- Project Scene Graph 是唯一业务真源；SVG、视频和缩略图都是派生产物。
- 预览和导出必须调用同一个 frame evaluator，不允许复制动画计算逻辑。
- 不引入新的运行时依赖、数据库、队列或渲染引擎，除非先创建 ADR 并得到用户批准。
- 不重构当前 Task 以外的模块；发现问题时记录到 `docs/follow-ups.md`。

## 2. Git 协议

- 禁止直接在 `main` 实现功能。
- 一个里程碑使用一个 `codex/<milestone>` 分支或独立 worktree。
- 开始 Task 前确认 `git status --short` 为空。
- 一个 Task 对应一个可独立审阅的提交；不得把多个 Task 压进一次提交。
- Commit 类型只使用：`feat`、`fix`、`test`、`refactor`、`docs`、`chore`。
- Commit 格式：`<type>(<scope>): <imperative summary>`。
- 不使用 `git add .`；只暂存当前 Task 明确列出的文件。
- 不改写已共享历史，不使用 `git reset --hard` 或强推。
- Task 失败时保留证据，不用空提交掩盖失败。

## 3. TDD 协议

每个行为变更必须遵守：

1. 写一个能表达用户行为或接口契约的失败测试。
2. 单独运行该测试，确认它因为缺少目标行为而失败。
3. 实现让测试通过的最小代码。
4. 运行目标测试、所属包测试、类型检查与 lint。
5. 只在全部通过后提交。

禁止先写实现再补测试。纯文档、生成锁文件和不会改变行为的配置可豁免，但必须执行计划中指定的验证命令。

## 4. 验证与完成声明

- “完成”“通过”“已修复”等表述必须附带本次运行的命令、退出码与摘要。
- 不得引用早于最后一次代码修改的测试结果。
- 浏览器 UI Task 必须提供 Playwright 结果和至少一张桌面截图；涉及响应式时同时提供窄屏截图。
- 渲染 Task 必须保留测试项目、首/中/尾帧图和 ffprobe JSON 作为 CI artifact。
- 安全 Task 必须证明攻击样本被拒绝，不能只证明正常 SVG 可用。

## 5. 代码质量

- TypeScript 开启 `strict`、`noUncheckedIndexedAccess` 和 `exactOptionalPropertyTypes`。
- 禁止业务层 `any`；边界数据先以 `unknown` 接收，再用 Zod 验证。
- 公开函数、Schema 字段和错误码必须有测试。
- 单文件超过 400 行、单函数超过 60 行时，在当前 Task 内拆分或记录有理由的例外。
- 错误必须使用稳定错误码；用户文案不得作为程序分支条件。
- 时间统一使用 frame 整数；仅 UI 展示层换算秒数。
- 所有随机值必须来自显式 seed，测试和导出禁止隐式随机。

## 6. 安全与隐私

- SVG 清洗采用白名单；拒绝脚本、事件属性、`foreignObject`、外部 URL 和 CSS `url()`。
- 外部资产必须经服务端代理、类型检查、大小限制和内容哈希后进入项目。
- 日志不得包含完整脚本、SVG、音频、授权头或签名 URL。
- AI patch 必须校验 `baseRevision`、`targetIds` 和锁定状态。
- 测试 fixture 不得包含真实用户内容或凭证。

## 7. 遇到不确定性

- 优先检查仓库、现有测试和 Spec，不凭记忆猜接口。
- 若选择会改变用户体验、数据模型、公开 API、安全边界或基础设施，停止并提出一个具体决策问题。
- 若只是局部实现细节，选择最小、可逆、符合现有模式的方案，并在提交说明中记录。
