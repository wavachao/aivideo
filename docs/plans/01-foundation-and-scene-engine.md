# SceneSVG M01 Foundation and Scene Engine Implementation Plan

> **For agentic workers:** execute task-by-task in `codex/m01-foundation`; do not begin M02 until the milestone gate passes.

**Goal:** establish a reproducible monorepo and the deterministic Schema → frame evaluation → SVG rendering path used by both editor preview and export.

**Architecture:** domain types live in `packages/schema`; `packages/timeline` is a pure frame evaluator; `packages/svg-renderer` converts evaluated data to React SVG; `packages/templates` creates valid Scenes without owning playback logic.

**Tech Stack:** Node 24, pnpm, Turborepo, TypeScript, Zod, React, Vitest, Testing Library.

## Global Constraints

- Follow `AGENTS.md` and `docs/EXECUTION_SPEC.md`.
- All frame values are non-negative integers.
- No DOM, clock, network, implicit randomness, or model dependency in `schema` and `timeline`.
- No free-form SVG string in Project data.
- Every Task ends in one focused commit.

---

### Task 1: Reproducible monorepo and quality commands

**Files:**

- Create: `.nvmrc`, `.editorconfig`, `.gitignore`, `.prettierignore`, `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `eslint.config.js`, `vitest.workspace.ts`
- Create: `apps/web/package.json`, `apps/api/package.json`, `apps/render-worker/package.json`
- Create: `packages/schema/package.json`, `packages/timeline/package.json`, `packages/svg-renderer/package.json`, `packages/templates/package.json`, `packages/editor-store/package.json`, `packages/ai-core/package.json`, `packages/asset-security/package.json`, `packages/test-fixtures/package.json`
- Create: each workspace `src/index.ts`
- Generate: `pnpm-lock.yaml`

**Interfaces:**

- Root scripts: `format`, `format:check`, `lint`, `typecheck`, `test`, `build`, `test:e2e`, `test:security`, `test:render`, `test:visual`.
- Workspace packages use `@scenesvg/<name>` and private version `0.0.0`.

- [ ] **Step 1: Confirm clean branch**

Run: `git status --short --branch`

Expected: branch `codex/m01-foundation`, no changed files.

- [ ] **Step 2: Create root workspace configuration**

Set `packageManager` to an exact pnpm version, engines to Node `>=24 <25`, ESM modules, strict TypeScript flags from `AGENTS.md`, and Turbo pipelines whose outputs exclude test coverage.

- [ ] **Step 3: Create workspace manifests and zero-side-effect entrypoints**

Each `src/index.ts` exports only a package version constant so typecheck and build prove package linkage without creating fake business behavior.

- [ ] **Step 4: Install and lock dependencies**

Run: `corepack enable`

Run: `pnpm install`

Expected: exit 0 and a new `pnpm-lock.yaml`.

- [ ] **Step 5: Verify the complete command surface**

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: exit 0; no script may be an `echo`, unconditional success, or skipped placeholder.

- [ ] **Step 6: Commit**

Run: `git add .nvmrc .editorconfig .gitignore .prettierignore package.json pnpm-workspace.yaml turbo.json tsconfig.base.json eslint.config.js vitest.workspace.ts pnpm-lock.yaml apps packages`

Run: `git commit -m "chore(repo): scaffold typed monorepo"`

---

### Task 2: Versioned Project, StoryPlan, and AI Patch schemas

**Files:**

- Create: `packages/schema/src/project.ts`, `packages/schema/src/story-plan.ts`, `packages/schema/src/ai-patch.ts`, `packages/schema/src/errors.ts`, `packages/schema/src/migrate.ts`
- Modify: `packages/schema/src/index.ts`
- Test: `packages/schema/src/project.test.ts`, `packages/schema/src/story-plan.test.ts`, `packages/schema/src/ai-patch.test.ts`, `packages/schema/src/migrate.test.ts`

**Interfaces:**

- Produces the five public exports in Execution Spec §5.2.
- `Project` uses discriminated node types: `text`, `rect`, `ellipse`, `line`, `path`, `icon`, `image`, `group`, `chart`, `mask`.
- `AnimationTrack` supports `position`, `scale`, `rotation`, `opacity`, `fill`, `stroke`, `strokeDashoffset`, `pathProgress`, `textReveal`, `numberValue`.

- [ ] **Step 1: Write failing contract tests**

Cover: valid minimal project; duplicate IDs; invalid fps; fractional/negative frames; unknown node type; invalid RGBA; missing asset; unknown higher schema version; StoryPlan scene count 2–20; AI patch missing `baseRevision`; patch operation outside supported paths.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/schema test`

Expected: FAIL because `ProjectSchema`, `StoryPlanSchema`, `AiPatchSchema` and migration functions are absent.

- [ ] **Step 3: Implement schemas and stable errors**

Use Zod discriminated unions. Add cross-record refinements for globally unique IDs and referenced asset/node existence. Throw a typed `SceneSvgValidationError` with `code`, `issues`, and no user content in its default string representation.

- [ ] **Step 4: Implement migration boundary**

`migrateProject()` accepts only schema version `1`; unknown higher versions throw `SCHEMA_VERSION_UNSUPPORTED`. It must clone/parse rather than return the caller's mutable object.

- [ ] **Step 5: Verify**

Run: `pnpm --filter @scenesvg/schema test -- --coverage`

Expected: PASS and all four coverage categories >= 90%.

Run: `pnpm --filter @scenesvg/schema typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 6: Commit**

Run: `git add packages/schema`

Run: `git commit -m "feat(schema): define versioned project contracts"`

---

### Task 3: Deterministic frame evaluator

**Files:**

- Create: `packages/timeline/src/evaluate-frame.ts`, `packages/timeline/src/interpolate-track.ts`, `packages/timeline/src/easing.ts`, `packages/timeline/src/scene-cursor.ts`, `packages/timeline/src/types.ts`
- Modify: `packages/timeline/src/index.ts`, `packages/timeline/package.json`
- Test: `packages/timeline/src/evaluate-frame.test.ts`, `packages/timeline/src/interpolate-track.test.ts`, `packages/timeline/src/easing.test.ts`, `packages/timeline/src/scene-cursor.test.ts`
- Fixture: `packages/test-fixtures/src/minimal-project.ts`

**Interfaces:**

- Consumes: `Project`, `AnimationTrack` from `@scenesvg/schema`.
- Produces: Execution Spec §5.3 interfaces and `EvaluatedComposition`, `EvaluatedNode`.
- Easing names: `linear`, `ease-in`, `ease-out`, `ease-in-out`, `cubic-bezier`, `spring-soft`.

- [ ] **Step 1: Write failing interpolation tests**

Use explicit expected values at before/start/mid/end/after frames. Cover scalar, vec2, RGBA, hold keyframes, cubic bezier, spring approximation, zero-duration track and overlapping tracks where later array order wins.

- [ ] **Step 2: Prove interpolation tests fail**

Run: `pnpm --filter @scenesvg/timeline test -- interpolate-track`

Expected: FAIL because `interpolateTrack` is missing.

- [ ] **Step 3: Implement interpolation as pure functions**

Clamp only at track boundaries; reject mismatched value types during Schema parsing rather than coercing here. Implement spring-soft as a fixed mathematical curve with no simulation state.

- [ ] **Step 4: Write failing composition tests**

Cover scene boundary selection, last legal frame, out-of-range frame, hidden node, group transform composition, brand token resolution and deep equality across 100 repeated evaluations.

- [ ] **Step 5: Implement evaluator and cursor**

Return a new immutable evaluated tree. Invalid composition or frame throws typed codes `COMPOSITION_NOT_FOUND` and `FRAME_OUT_OF_RANGE`.

- [ ] **Step 6: Verify purity and coverage**

Run: `TZ=UTC pnpm --filter @scenesvg/timeline test -- --coverage`

Run: `TZ=Asia/Shanghai pnpm --filter @scenesvg/timeline test`

Expected: both PASS with identical snapshots; coverage categories >= 95%.

Run: `pnpm --filter @scenesvg/timeline typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 7: Commit**

Run: `git add packages/timeline packages/test-fixtures packages/schema/package.json pnpm-lock.yaml`

Run: `git commit -m "feat(timeline): evaluate deterministic animation frames"`

---

### Task 4: Safe React SVG renderer

**Files:**

- Create: `packages/svg-renderer/src/svg-composition.tsx`, `packages/svg-renderer/src/render-node.tsx`, `packages/svg-renderer/src/render-static-svg.ts`, `packages/svg-renderer/src/escape.ts`
- Modify: `packages/svg-renderer/src/index.ts`, `packages/svg-renderer/package.json`, `packages/timeline/src/types.ts`
- Test: `packages/svg-renderer/src/svg-composition.test.tsx`, `packages/svg-renderer/src/render-static-svg.test.tsx`

**Interfaces:**

- Consumes: `EvaluatedComposition` only.
- Produces: Execution Spec §5.4 interfaces.
- DOM nodes include `data-node-id`; export mode excludes editor handles and selection attributes.

- [ ] **Step 1: Write failing renderer tests**

Assert exact semantic elements for text, rect, ellipse, line, path, icon, image, group, chart and mask. Include text containing `<script>`, quotes and ampersands and prove output is escaped text, not executable markup.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/svg-renderer test`

Expected: FAIL because renderer exports are missing.

- [ ] **Step 3: Implement node renderers**

Use React element props, never `dangerouslySetInnerHTML`. Unsupported evaluated node throws `RENDER_NODE_UNSUPPORTED`. Images accept only already-resolved `asset://<id>` URLs mapped by caller; renderer itself performs no fetch.

- [ ] **Step 4: Implement static serialization**

Use `renderToStaticMarkup`; add XML namespace and deterministic attribute ordering where snapshots depend on it. Do not embed script or event handlers.

- [ ] **Step 5: Verify**

Run: `pnpm --filter @scenesvg/svg-renderer test -- --coverage`

Expected: PASS; coverage categories >= 90%.

Run: `pnpm --filter @scenesvg/svg-renderer typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 6: Commit**

Run: `git add packages/svg-renderer packages/timeline pnpm-lock.yaml`

Run: `git commit -m "feat(renderer): render evaluated scenes as safe SVG"`

---

### Task 5: Template contract and first three responsive templates

**Files:**

- Create: `packages/templates/src/types.ts`, `packages/templates/src/registry.ts`, `packages/templates/src/layout.ts`
- Create: `packages/templates/src/templates/hook-title.ts`, `packages/templates/src/templates/kpi.ts`, `packages/templates/src/templates/three-point-list.ts`
- Modify: `packages/templates/src/index.ts`, `packages/templates/package.json`
- Test: `packages/templates/src/registry.test.ts`, `packages/templates/src/layout.test.ts`, `packages/templates/src/templates/templates.test.ts`

**Interfaces:**

```ts
export type TemplateInput = {
  sceneId: string;
  composition: { width: number; height: number };
  slots: Record<string, string | number | readonly number[]>;
  brand: BrandTokens;
};
export interface SceneTemplate {
  id: string;
  slotSchema: z.ZodTypeAny;
  create(input: TemplateInput): Scene;
}
export function getTemplate(id: string): SceneTemplate;
```

- [ ] **Step 1: Write failing registry and layout tests**

Cover stable IDs, duplicate registration rejection, unknown ID error, missing slot error, safe-area bounds, minimum text size and distinct layouts for 1080×1920, 1920×1080 and 1080×1080.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/templates test`

Expected: FAIL because registry and templates are missing.

- [ ] **Step 3: Implement registry and shared layout primitives**

Provide `safeRect`, `stack`, `split`, `fitText` and token lookup. `fitText` returns a declared overflow result when minimum size cannot fit; it must not silently clip.

- [ ] **Step 4: Implement three templates**

Each template has separate portrait, landscape and square rules, valid Product Spec scene purpose, token references and semantic animation presets expressed as AnimationTracks.

- [ ] **Step 5: Verify all generated Scenes through ProjectSchema**

Run: `pnpm --filter @scenesvg/templates test -- --coverage`

Expected: 9 ratio/template cases PASS and every generated Scene parses inside a Project fixture.

Run: `pnpm typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 6: Commit**

Run: `git add packages/templates packages/test-fixtures pnpm-lock.yaml`

Run: `git commit -m "feat(templates): add responsive scene foundations"`

---

### Task 6: Cross-package golden fixture and M01 CI gate

**Files:**

- Create: `packages/test-fixtures/src/golden-project.ts`, `packages/test-fixtures/src/index.ts`
- Create: `packages/svg-renderer/src/golden.integration.test.tsx`
- Create: `.github/workflows/ci.yml`
- Create: `docs/evidence/m01-foundation.md`
- Modify: root `package.json`, `turbo.json`

**Interfaces:**

- Golden fixture has all 10 node types, three scenes, three aspect ratios, brand tokens and at least one track for every supported animatable property.

- [ ] **Step 1: Write failing golden integration test**

Parse fixture, evaluate frames at 0/25/50/75/last percent for each composition, render static SVG, assert stable snapshots and no `NaN`, `undefined`, remote URL or executable element.

- [ ] **Step 2: Prove failure before fixture completion**

Run: `pnpm --filter @scenesvg/svg-renderer test -- golden.integration`

Expected: FAIL because complete golden fixture/snapshots do not exist.

- [ ] **Step 3: Complete fixture and snapshots**

Snapshots must be human-reviewed for scene selection, transforms, text escaping and template bounds before acceptance.

- [ ] **Step 4: Add CI**

Workflow uses frozen install, format, lint, typecheck, test with coverage, and build. Cache pnpm store only; never cache generated snapshots as a substitute for repository state.

- [ ] **Step 5: Run milestone gate from clean state**

Run: `pnpm install --frozen-lockfile && pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Expected: exit 0 for all commands.

- [ ] **Step 6: Record evidence**

Write exact command versions, exit codes, coverage summaries and reviewed snapshot paths to `docs/evidence/m01-foundation.md`.

- [ ] **Step 7: Commit**

Run: `git add packages/test-fixtures packages/svg-renderer .github/workflows/ci.yml docs/evidence/m01-foundation.md package.json turbo.json pnpm-lock.yaml`

Run: `git commit -m "test(core): lock deterministic scene pipeline"`

## Milestone Verification

Run: `git status --short`

Expected: empty.

Run: `git log --oneline main..HEAD`

Expected: exactly six focused Task commits in execution order.

Run the complete CI command from Task 6 once more after the final commit. Only then is M01 eligible for review and merge.
