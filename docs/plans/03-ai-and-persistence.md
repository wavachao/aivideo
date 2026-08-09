# SceneSVG M03 AI and Persistence Implementation Plan

> **For agentic workers:** execute in `codex/m03-ai-persistence` from reviewed M02. Real model credentials are optional; the deterministic fake provider is mandatory.

**Goal:** persist immutable project revisions and controlled assets, then add schema-bound StoryPlan, scene generation and selection-scoped AI patch workflows.

**Architecture:** Fastify routes call application services; PostgreSQL stores metadata and immutable JSON snapshots; S3-compatible storage owns binary assets; AI adapters return `unknown` and cannot bypass Zod or patch-scope validation.

**Tech Stack:** Fastify, Drizzle, PostgreSQL, pg-boss, S3 API, Zod, DOMPurify, Vitest, Playwright.

## Global Constraints

- API tests run against an isolated PostgreSQL database, not mocks, for persistence behavior.
- AI E2E uses a deterministic fake provider and no network.
- Full user script, SVG and audio content never enters logs.
- Every mutation requires workspace/project authorization and optimistic revision checks.

---

### Task 13: Fastify API foundation and stable error envelope

**Files:**

- Create: `apps/api/src/server.ts`, `apps/api/src/app.ts`, `apps/api/src/config.ts`, `apps/api/src/http/error-handler.ts`, `apps/api/src/http/request-context.ts`, `apps/api/src/routes/health.ts`
- Create: `apps/api/src/testing/build-test-app.ts`
- Test: `apps/api/src/http/error-handler.test.ts`, `apps/api/src/routes/health.test.ts`
- Infra: `infra/compose.yaml`, `.env.example`

**Interfaces:**

- `buildApp(deps: AppDependencies): FastifyInstance` has no hidden global dependencies.
- Error envelope matches Execution Spec §5.7 and always includes request ID.
- `/health/live` checks process only; `/health/ready` checks database and object store dependencies.

- [ ] **Step 1: Write failing HTTP contract tests**

Cover success request ID, validation error, unknown route, internal error redaction, liveness and dependency readiness failure.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/api test -- error-handler health`

Expected: FAIL because API app is absent.

- [ ] **Step 3: Implement dependency-injected app**

Use typed config parsing at startup. Test app injects fake health dependencies but exercises real Fastify serialization and error handling.

- [ ] **Step 4: Verify and commit**

Run: `pnpm --filter @scenesvg/api test && pnpm --filter @scenesvg/api typecheck && pnpm lint`

Expected: PASS.

Run: `git add apps/api infra/compose.yaml .env.example pnpm-lock.yaml`

Run: `git commit -m "feat(api): establish typed service boundary"`

---

### Task 14: Project revision persistence and optimistic locking

**Files:**

- Create: `apps/api/src/db/client.ts`, `apps/api/src/db/schema.ts`, `apps/api/src/db/migrations/0001_projects.sql`
- Create: `apps/api/src/projects/project-repository.ts`, `apps/api/src/projects/project-service.ts`, `apps/api/src/routes/projects.ts`
- Test: `apps/api/src/projects/project-repository.integration.test.ts`, `apps/api/src/routes/projects.integration.test.ts`

**Interfaces:**

```ts
interface ProjectRepository {
  create(input: CreateProjectRecord): Promise<ProjectRecord>;
  getRevision(projectId: string, revision: number): Promise<ProjectRevisionRecord | null>;
  saveRevision(input: SaveRevisionInput): Promise<ProjectRevisionRecord>;
}
```

- Routes: `POST /v1/projects`, `GET /v1/projects/:id`, `PATCH /v1/projects/:id`.
- `PATCH` requires `baseRevision`; conflict returns 409 `PROJECT_REVISION_CONFLICT`.

- [ ] **Step 1: Write failing database tests**

Cover immutable revision rows, monotonic revision, SHA-256 hash, stale concurrent writes, project not found, soft delete exclusion and cross-workspace isolation.

- [ ] **Step 2: Prove failure against a real test database**

Run: `pnpm infra:up && pnpm --filter @scenesvg/api db:migrate:test && pnpm --filter @scenesvg/api test:integration -- project-repository`

Expected: FAIL because schema/repository are absent.

- [ ] **Step 3: Implement migration, repository, service, and routes**

Use a transaction locking the project row for revision increment. Store parsed Project JSONB and canonical content hash. Do not mutate old snapshots.

- [ ] **Step 4: Verify conflict behavior through HTTP**

Run: `pnpm --filter @scenesvg/api test:integration -- projects`

Expected: PASS, including two writes from revision 1 where exactly one succeeds.

- [ ] **Step 5: Commit**

Run: `git add apps/api/src/db apps/api/src/projects apps/api/src/routes/projects.ts pnpm-lock.yaml`

Run: `git commit -m "feat(api): persist immutable project revisions"`

---

### Task 15: Asset storage and strict SVG sanitization

**Files:**

- Create: `packages/asset-security/src/sanitize-svg.ts`, `packages/asset-security/src/inspect-svg.ts`, `packages/asset-security/src/hash.ts`, `packages/asset-security/src/limits.ts`
- Modify: `packages/asset-security/src/index.ts`
- Create: `packages/test-fixtures/src/svg-attacks.ts`
- Create: `apps/api/src/assets/asset-store.ts`, `apps/api/src/assets/asset-service.ts`, `apps/api/src/routes/assets.ts`
- Test: `packages/asset-security/src/sanitize-svg.test.ts`, `apps/api/src/assets/asset-service.integration.test.ts`, `apps/api/src/routes/assets.integration.test.ts`

**Interfaces:**

```ts
export function sanitizeSvg(input: string): SanitizedSvg;
export type SanitizedSvg = { markup: string; sha256: string; removed: readonly SanitizationFinding[] };
```

- Upload route accepts SVG, supported audio and raster image types with explicit size limits.
- Stored assets use generated IDs and content hash; clients never choose object keys.

- [ ] **Step 1: Write failing security tests**

Include script, every `on*` attribute family, `foreignObject`, external href/xlink, CSS URL, data URL, nested namespace confusion, deep tree, oversized path, entity/doctype and valid local gradient/clip/mask cases.

- [ ] **Step 2: Prove attacks are currently accepted or function missing**

Run: `pnpm --filter @scenesvg/asset-security test`

Expected: FAIL for every missing rejection behavior.

- [ ] **Step 3: Implement parsed-DOM allowlist**

Use DOMPurify plus explicit post-parse checks from Execution Spec §8. Regex alone is prohibited. Sanitize in an isolated DOM and serialize only approved namespace content.

- [ ] **Step 4: Implement storage service**

Server re-inspects before storage, hashes content, stores sanitized SVG only for rendering, and retains original only in a quarantined key inaccessible to render pages. In-memory fake and S3 adapter share one interface.

- [ ] **Step 5: Verify**

Run: `pnpm test:security && pnpm --filter @scenesvg/api test:integration -- asset`

Expected: PASS with a finding for each malicious construct and no network request during inspection.

- [ ] **Step 6: Commit**

Run: `git add packages/asset-security packages/test-fixtures apps/api/src/assets apps/api/src/routes/assets.ts pnpm-lock.yaml`

Run: `git commit -m "feat(security): quarantine and sanitize uploaded assets"`

---

### Task 16: AI provider boundary and validated StoryPlan generation

**Files:**

- Create: `packages/ai-core/src/provider.ts`, `packages/ai-core/src/fake-provider.ts`, `packages/ai-core/src/story-plan-service.ts`, `packages/ai-core/src/prompt-contract.ts`, `packages/ai-core/src/redaction.ts`
- Modify: `packages/ai-core/src/index.ts`
- Create: `apps/api/src/ai/ai-dependencies.ts`, `apps/api/src/routes/story-plan.ts`
- Test: `packages/ai-core/src/story-plan-service.test.ts`, `packages/ai-core/src/redaction.test.ts`, `apps/api/src/routes/story-plan.test.ts`

**Interfaces:**

- Implements `AiProvider` from Execution Spec §5.6.
- Route: `POST /v1/projects/:id/story-plan:generate`.
- Returns validated StoryPlan plus `needsVerification` facts; invalid provider output returns `AI_OUTPUT_INVALID` without persisting it.

- [ ] **Step 1: Write failing service tests**

Cover valid deterministic output, 1/21 scenes, invented number marker, malformed unknown, provider timeout, retry only for transient failures, and log redaction.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/ai-core test`

Expected: FAIL because provider/service are absent.

- [ ] **Step 3: Implement provider-neutral service**

The prompt contract describes allowed scene purposes/templates and demands JSON data only. Service parses with StoryPlanSchema, attaches source fact IDs and never logs full prompt/output.

- [ ] **Step 4: Implement deterministic fake provider**

Fixture output is derived from a stable input hash and checked into test-fixtures. It must support scripted invalid/timeout cases for tests without environment branching in production service.

- [ ] **Step 5: Verify and commit**

Run: `pnpm --filter @scenesvg/ai-core test -- --coverage && pnpm --filter @scenesvg/api test -- story-plan`

Expected: PASS; AI Core coverage categories >= 90%.

Run: `git add packages/ai-core packages/test-fixtures apps/api/src/ai apps/api/src/routes/story-plan.ts pnpm-lock.yaml`

Run: `git commit -m "feat(ai): generate schema-bound story plans"`

---

### Task 17: Storyboard approval and progressive scene generation

**Files:**

- Create: `packages/ai-core/src/scene-generation-service.ts`
- Create: `apps/api/src/routes/scenes.ts`
- Create: `apps/web/src/features/storyboard/storyboard.tsx`, `apps/web/src/features/storyboard/story-card.tsx`, `apps/web/src/features/storyboard/story-duration.ts`, `apps/web/src/features/storyboard/generation-progress.tsx`
- Test: `packages/ai-core/src/scene-generation-service.test.ts`, `apps/api/src/routes/scenes.test.ts`, `apps/web/src/features/storyboard/*.test.tsx`
- E2E: `apps/web/e2e/storyboard.spec.ts`

**Interfaces:**

- Route: `POST /v1/projects/:id/scenes:generate` with confirmed StoryPlan revision.
- Scene generation returns per-scene status and persists each valid Scene revision independently; one failed scene does not discard completed scenes.

- [ ] **Step 1: Write failing storyboard UI tests**

Cover generate, reorder, split, merge, lock, rewrite, total duration warning, confirmation and partial generation failure with retry.

- [ ] **Step 2: Write failing scene service tests**

Cover supported template only, slot validation, user-locked scene preservation, ProjectSchema parse and safe-template fallback after two invalid provider responses.

- [ ] **Step 3: Prove failure**

Run: `pnpm --filter @scenesvg/ai-core test -- scene-generation && pnpm --filter @scenesvg/web test -- storyboard`

Expected: FAIL because services/components are absent.

- [ ] **Step 4: Implement service, route, and UI**

UI allows entering editor when one scene is ready. Failed cards show stable reason and retry action; no infinite automatic retry.

- [ ] **Step 5: Add offline E2E**

Using fake provider: create script, review six cards, reorder, confirm, observe progressive readiness, retry one scripted failure, and enter editor with all scenes valid.

- [ ] **Step 6: Verify and commit**

Run: `pnpm --filter @scenesvg/ai-core test && pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- storyboard.spec.ts`

Expected: PASS.

Run: `git add packages/ai-core apps/api/src/routes/scenes.ts apps/web/src/features/storyboard apps/web/e2e/storyboard.spec.ts`

Run: `git commit -m "feat(ai): approve and generate storyboard scenes"`

---

### Task 18: Selection-scoped AI patch, autosave, and M03 gate

**Files:**

- Create: `packages/ai-core/src/patch-service.ts`, `packages/ai-core/src/validate-patch-scope.ts`, `packages/ai-core/src/apply-patch.ts`
- Create: `apps/api/src/routes/ai-patches.ts`
- Create: `apps/web/src/features/ai-edit/ai-edit-panel.tsx`, `apps/web/src/features/ai-edit/patch-preview.tsx`, `apps/web/src/features/save/use-autosave.ts`, `apps/web/src/features/save/conflict-dialog.tsx`
- Test: matching package and app test files
- E2E: `apps/web/e2e/ai-patch-and-save.spec.ts`
- Evidence: `docs/evidence/m03-ai-persistence.md`

**Interfaces:**

- Routes: `POST /v1/projects/:id/ai-patches:preview`, `POST /v1/projects/:id/ai-patches/:patchId:apply`.
- Patch is immutable, expires, binds project/revision/target IDs and is applied as one Editor `BatchCommand` plus persisted revision.
- Autosave debounce is 2 seconds after last Project command.

- [ ] **Step 1: Write failing patch security tests**

Cover allowed property edit, sibling/parent escape, missing ID, locked node, asset injection, scene deletion, stale revision, expired patch, tampered patch ID and atomic rollback.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/ai-core test -- patch`

Expected: FAIL because validation/application are missing.

- [ ] **Step 3: Implement patch service and endpoints**

Persist preview server-side with hash; apply loads server copy rather than trusting client operations. Return change summary and warnings without arbitrary provider prose.

- [ ] **Step 4: Implement preview/apply UI and autosave conflict path**

User can accept all, reject all, or accept supported independent operations. Conflict dialog offers reload remote or save a copy; it never silently overwrites.

- [ ] **Step 5: Add offline E2E**

Select three cards, request stagger patch, prove fourth card unchanged, accept, autosave, create simulated stale revision in second page, and verify conflict UI.

- [ ] **Step 6: Run M03 gate**

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm test:e2e && pnpm test:security`

Expected: exit 0.

- [ ] **Step 7: Record evidence and commit**

Record database version, migration hash, attack fixture count, E2E summary and proof that fake provider made zero network calls.

Run: `git add packages/ai-core apps/api apps/web/src/features/ai-edit apps/web/src/features/save apps/web/e2e/ai-patch-and-save.spec.ts docs/evidence/m03-ai-persistence.md`

Run: `git commit -m "feat(ai): apply revision-safe scoped edits"`

## Milestone Verification

Run: `git status --short`

Expected: empty.

Run: `git log --oneline main..HEAD`

Expected: six focused Task commits. Shut down test infrastructure only after evidence is captured: `pnpm infra:down`.
