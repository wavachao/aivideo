# SceneSVG

AI 驱动的结构化 SVG 信息视频工作台。

## 文档入口

1. [产品与架构设计基线](./PRODUCT_SPEC.md)：解释为什么做、为谁做、产品边界和总体架构。
2. [AI 工程执行规范](./docs/EXECUTION_SPEC.md)：锁定技术栈、仓库结构、接口、质量门和 Git 工作流。
3. [MVP 实现计划索引](./docs/plans/README.md)：按依赖顺序执行的四个里程碑计划。
4. [AI 协作约束](./AGENTS.md)：任何编码 Agent 开始工作前必须阅读。

## 当前状态

- 产品调研：完成。
- 产品设计 Spec：完成。
- AI 可执行工程计划：完成。
- 产品实现：尚未开始。

除非用户明确改变范围，后续实现必须以 `PRODUCT_SPEC.md` 与 `docs/EXECUTION_SPEC.md` 为准。若两者冲突，工程行为以 Execution Spec 为准，产品行为以 Product Spec 为准；无法判断时停止并记录决策请求。

## 推荐执行方式

```bash
git switch main
git pull --ff-only
git worktree add ../aivideo-mvp -b codex/mvp-foundation
cd ../aivideo-mvp
```

然后从 [Plan 01](./docs/plans/01-foundation-and-scene-engine.md) 开始，每次只执行一个 Task。每个 Task 都必须经历失败测试、最小实现、全量相关测试和独立提交。
