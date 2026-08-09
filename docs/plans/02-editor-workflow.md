# SceneSVG M02 Editor Workflow Implementation Plan

> **For agentic workers:** execute in `codex/m02-editor` created from reviewed M01. Each Task must preserve the deterministic core interfaces.

**Goal:** deliver the browser workflow from new project setup to editable multi-ratio SVG preview with command-based history and a simplified timeline.

**Architecture:** `apps/web` owns routes and UI; persistent Project mutations go through `packages/editor-store`; canvas rendering reuses `@scenesvg/timeline` and `@scenesvg/svg-renderer`; templates remain pure domain producers.

**Tech Stack:** React, Vite, Zustand, React Router, Testing Library, Playwright.

## Global Constraints

- UI state such as open panels, zoom and hover never enters Project JSON.
- Pointer drag becomes one history command at pointer-up.
- Mobile is preview/light-edit only; full timeline is not required below 768px.
- Accessible names and keyboard behavior are part of acceptance, not cleanup.

---

### Task 7: Web shell, routes, and project creation wizard

**Files:**

- Create: `apps/web/index.html`, `apps/web/src/main.tsx`, `apps/web/src/app.tsx`, `apps/web/src/styles/tokens.css`, `apps/web/src/styles/global.css`
- Create: `apps/web/src/routes/home.tsx`, `apps/web/src/routes/new-project.tsx`, `apps/web/src/routes/editor.tsx`
- Create: `apps/web/src/features/new-project/new-project-form.tsx`, `apps/web/src/features/new-project/create-local-project.ts`
- Test: `apps/web/src/features/new-project/new-project-form.test.tsx`, `apps/web/src/app.test.tsx`
- E2E: `apps/web/e2e/new-project.spec.ts`

**Interfaces:**

- Route `/projects/new` collects script, use case, ratio, duration, narration mode, style and brand preset.
- `createLocalProject(input: NewProjectInput): Project` creates a valid local draft with one placeholder-free initial Hook scene.

- [ ] **Step 1: Write failing wizard tests**

Cover 49/50/8,000/8,001 character boundaries, default 9:16 and 30 seconds, keyboard submission, visible validation summary and no navigation on invalid input.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- new-project-form`

Expected: FAIL because route and form are absent.

- [ ] **Step 3: Implement accessible shell and wizard**

Use semantic form controls, persistent labels, visible focus, responsive tokens and Chinese default copy. Do not call AI yet; successful submission creates a local Project and routes to `/projects/:id/editor`.

- [ ] **Step 4: Add first E2E**

Test a keyboard-only user creating a 9:16 project and seeing the editor shell with project title, scene list, canvas, inspector and timeline landmarks.

- [ ] **Step 5: Verify**

Run: `pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- new-project.spec.ts`

Expected: PASS.

Run: `pnpm typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 6: Commit**

Run: `git add apps/web packages/schema pnpm-lock.yaml`

Run: `git commit -m "feat(web): add project creation workflow"`

---

### Task 8: Command-based editor store with undo and redo

**Files:**

- Create: `packages/editor-store/src/store.ts`, `packages/editor-store/src/commands/update-node.ts`, `packages/editor-store/src/commands/reorder-scenes.ts`, `packages/editor-store/src/commands/resize-scene.ts`, `packages/editor-store/src/history.ts`
- Modify: `packages/editor-store/src/index.ts`, `packages/editor-store/package.json`
- Test: `packages/editor-store/src/store.test.ts`, `packages/editor-store/src/history.test.ts`, `packages/editor-store/src/commands/commands.test.ts`
- Integrate: `apps/web/src/features/editor/editor-provider.tsx`

**Interfaces:**

- Produces Execution Spec §5.5.
- Additional commands: `UpdateNodeCommand`, `ReorderScenesCommand`, `SetSceneDurationCommand`, `BatchCommand`.
- Store exposes `isDirty`, `revision`, `canUndo`, `canRedo`.

- [ ] **Step 1: Write failing history tests**

Cover execute, undo, redo, redo invalidation, selection preservation, locked node rejection, batch atomicity and 100 pointer-move updates collapsed into one committed command.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/editor-store test`

Expected: FAIL because store and commands are missing.

- [ ] **Step 3: Implement immutable commands**

Commands must return new Project values and never mutate the previous revision. Unknown node returns `NODE_NOT_FOUND`; locked node returns `NODE_LOCKED`.

- [ ] **Step 4: Bind provider and keyboard shortcuts**

Implement Ctrl/Cmd+Z and Ctrl/Cmd+Shift+Z; ignore shortcuts while native text editing handles its own history.

- [ ] **Step 5: Verify**

Run: `pnpm --filter @scenesvg/editor-store test -- --coverage`

Expected: PASS; coverage categories >= 95%.

Run: `pnpm typecheck && pnpm lint`

Expected: exit 0.

- [ ] **Step 6: Commit**

Run: `git add packages/editor-store apps/web/src/features/editor pnpm-lock.yaml`

Run: `git commit -m "feat(editor): add reversible project commands"`

---

### Task 9: Scene list and selectable SVG canvas

**Files:**

- Create: `apps/web/src/features/editor/editor-layout.tsx`, `apps/web/src/features/scenes/scene-list.tsx`, `apps/web/src/features/canvas/canvas-stage.tsx`, `apps/web/src/features/canvas/selection-overlay.tsx`, `apps/web/src/features/canvas/pointer-transform.ts`
- Modify: `apps/web/src/routes/editor.tsx`
- Test: `apps/web/src/features/scenes/scene-list.test.tsx`, `apps/web/src/features/canvas/canvas-stage.test.tsx`, `apps/web/src/features/canvas/pointer-transform.test.ts`
- E2E: `apps/web/e2e/canvas-edit.spec.ts`

**Interfaces:**

- `CanvasStage` derives current frame using `evaluateFrame` and renders `SvgComposition`.
- Pointer transform emits `{nodeIds, from, to}` only on pointer-up; store converts it into one `BatchCommand`.

- [ ] **Step 1: Write failing interaction tests**

Cover scene selection, reorder, node click, shift multi-select, blank-canvas deselect, locked node, keyboard nudge 1px/10px, drag transform and safe-area warning.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- canvas-stage scene-list pointer-transform`

Expected: FAIL because components are absent.

- [ ] **Step 3: Implement scene list and canvas**

Do not maintain a second visual scene representation. Overlay calculates bounds from evaluated nodes but writes source-node transforms through commands.

- [ ] **Step 4: Add Playwright drag E2E**

Drag a rect, assert one undo returns exact original Project JSON, redo restores exact transformed JSON, and refresh loads current in-memory fixture for this milestone.

- [ ] **Step 5: Capture responsive evidence**

Run E2E screenshots at 1440×1000 and 820×1180; save CI artifacts, not repository binaries.

- [ ] **Step 6: Verify and commit**

Run: `pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- canvas-edit.spec.ts`

Expected: PASS.

Run: `git add apps/web packages/svg-renderer`

Run: `git commit -m "feat(editor): add scene list and SVG canvas"`

---

### Task 10: Inspector for content, transform, style, and layers

**Files:**

- Create: `apps/web/src/features/inspector/inspector.tsx`, `apps/web/src/features/inspector/content-panel.tsx`, `apps/web/src/features/inspector/transform-panel.tsx`, `apps/web/src/features/inspector/style-panel.tsx`, `apps/web/src/features/inspector/layer-actions.tsx`
- Create: `apps/web/src/components/number-field.tsx`, `apps/web/src/components/color-field.tsx`
- Test: corresponding `*.test.tsx` files in the same folders
- E2E: extend `apps/web/e2e/canvas-edit.spec.ts`

**Interfaces:**

- Inspector values operate on source Node props, not evaluated values.
- Mixed selection displays `Mixed`; committing a value applies one BatchCommand to compatible nodes.

- [ ] **Step 1: Write failing inspector tests**

Cover text edit, numeric parse, bounds, RGBA validation, mixed values, layer up/down, lock, hide, duplicate, delete and error recovery without losing focus.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- inspector`

Expected: FAIL because panels are absent.

- [ ] **Step 3: Implement typed fields and commands**

Changes commit on Enter/blur; Escape restores prior value. Invalid intermediate text remains local and never enters Project.

- [ ] **Step 4: Add E2E keyboard path**

Select title, replace text, duplicate it, move layer, undo four times, redo four times, and assert final canvas text and Project snapshot.

- [ ] **Step 5: Verify and commit**

Run: `pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- canvas-edit.spec.ts`

Expected: PASS.

Run: `git add apps/web packages/editor-store`

Run: `git commit -m "feat(editor): add typed node inspector"`

---

### Task 11: Simplified timeline and animation presets

**Files:**

- Create: `apps/web/src/features/timeline/timeline.tsx`, `apps/web/src/features/timeline/playhead.tsx`, `apps/web/src/features/timeline/animation-block.tsx`, `apps/web/src/features/timeline/animation-presets.ts`, `apps/web/src/features/player/use-playback.ts`
- Modify: `packages/editor-store/src/commands/update-animation.ts`, `packages/editor-store/src/index.ts`
- Test: `apps/web/src/features/timeline/*.test.tsx`, `apps/web/src/features/player/use-playback.test.ts`, `packages/editor-store/src/commands/update-animation.test.ts`
- E2E: `apps/web/e2e/timeline.spec.ts`

**Interfaces:**

- Preset IDs: `fade`, `slide`, `pop`, `scale`, `wipe`, `draw`, `count-up`, `stagger`, `pulse`, `emphasis`, `follow-path`.
- `usePlayback()` advances integer frames and drops visual frames when late without changing project time.

- [ ] **Step 1: Write failing playback and timeline tests**

Cover play/pause/seek, last frame stop, scene boundary, drag animation block, duration clamp, preset application, duplicate animation, remove animation and reduced-motion preview.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- timeline use-playback`

Expected: FAIL because timeline/player are missing.

- [ ] **Step 3: Implement player and timeline**

Playback reads `performance.now()` only to choose the requested integer frame; `evaluateFrame` remains pure. Timeline displays semantic blocks by default and property rows only after explicit expansion.

- [ ] **Step 4: Implement preset-to-track conversion**

Conversion is a pure function covered for every preset. Stagger takes explicit node order and frame gap; no random order.

- [ ] **Step 5: Add E2E**

Apply stagger to three nodes, seek exact frames, assert expected opacity/position attributes, undo and verify tracks removed.

- [ ] **Step 6: Verify and commit**

Run: `pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- timeline.spec.ts`

Expected: PASS.

Run: `git add apps/web packages/editor-store`

Run: `git commit -m "feat(editor): add semantic animation timeline"`

---

### Task 12: Remaining templates, multi-ratio preview, audio schema, and M02 gate

**Files:**

- Create nine templates under `packages/templates/src/templates/`: `comparison.ts`, `timeline.ts`, `process.ts`, `quote.ts`, `bar-chart.ts`, `line-chart.ts`, `donut-chart.ts`, `icon-grid.ts`, `cta.ts`
- Create: `apps/web/src/features/composition/composition-switcher.tsx`, `apps/web/src/features/audio/audio-track.tsx`, `apps/web/src/features/audio/caption-track.tsx`
- Modify: `packages/schema/src/project.ts`, `packages/templates/src/registry.ts`, `packages/test-fixtures/src/golden-project.ts`
- Test: `packages/templates/src/templates/all-templates.test.ts`, `apps/web/src/features/composition/composition-switcher.test.tsx`, `apps/web/src/features/audio/audio-track.test.tsx`
- E2E: `apps/web/e2e/editor-workflow.spec.ts`
- Evidence: `docs/evidence/m02-editor.md`

**Interfaces:**

- Project adds `audioTracks` and `captions` with frame-based timing; audio binary is referenced by asset ID.
- Ratio override is keyed by `{compositionId,nodeId}` and never mutates other Composition layouts.

- [ ] **Step 1: Write failing template matrix tests**

For 12 templates × 3 ratios × short/long Chinese and English content, assert Schema validity, safe-area bounds, no minimum-font violation and explicit overflow result where content cannot fit.

- [ ] **Step 2: Implement remaining templates**

Charts retain source data and semantic chart nodes. Do not convert chart output to path data in the template package.

- [ ] **Step 3: Write and implement ratio/audio UI tests**

Cover switch without content loss, independent override, upload metadata placeholder, scene binding, caption edit and invalid timestamp rejection. Binary upload/persistence waits for M03.

- [ ] **Step 4: Add full local editor E2E**

Create project, choose template, edit title, apply animation, switch all ratios, add audio metadata/caption, undo/redo and export Project JSON locally.

- [ ] **Step 5: Run M02 gate**

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e`

Expected: exit 0; Playwright desktop and tablet screenshots produced as artifacts.

- [ ] **Step 6: Record evidence and commit**

Write command versions, summaries, screenshot artifact names and known Product Spec non-goals to `docs/evidence/m02-editor.md`.

Run: `git add packages/templates packages/schema packages/test-fixtures apps/web docs/evidence/m02-editor.md`

Run: `git commit -m "feat(editor): complete responsive MVP workflow"`

## Milestone Verification

Run: `git status --short`

Expected: empty.

Run: `git log --oneline main..HEAD`

Expected: six focused Task commits. Re-run the M02 gate after the final commit before review.
