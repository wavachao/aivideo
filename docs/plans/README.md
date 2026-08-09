# SceneSVG MVP Implementation Plans

这些计划按依赖顺序执行。每份计划都应在独立 worktree/分支中完成，并在通过里程碑质量门后合入 `main`。

| 顺序 | 计划 | 主要结果 | 前置条件 |
|---:|---|---|---|
| 1 | [Foundation and Scene Engine](./01-foundation-and-scene-engine.md) | monorepo、Schema、frame evaluator、SVG renderer、模板 | 无 |
| 2 | [Editor Workflow](./02-editor-workflow.md) | 项目向导、画布、属性、时间轴、undo/redo、多比例 | M01 |
| 3 | [AI and Persistence](./03-ai-and-persistence.md) | revision、资产安全、StoryPlan、Scene、AI patch | M01、M02 |
| 4 | [Render and Release Hardening](./04-render-and-release.md) | 云渲染、音频、导出、安全、视觉与性能验收 | M01–M03 |

## 执行规则

1. 一次只执行一个 Task。
2. 勾选 Step 前必须真的完成并保留命令输出。
3. 计划中的接口名是契约，不得在下游 Task 单方面改名。
4. 每个 Task 最后一个 Step 是精确暂存与提交。
5. 里程碑完成后执行 `docs/EXECUTION_SPEC.md` 中的 CI 门，并把摘要写入 PR。

## 状态标记

- `[ ]` 未开始。
- `[x]` 已完成且验证。
- 若受阻，在 Task 标题下增加 `Blocked:`、完整错误和已尝试方案；不得勾选。
