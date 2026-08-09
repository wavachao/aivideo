# SceneSVG M04 Render and Release Hardening Implementation Plan

> **For agentic workers:** execute in `codex/m04-render-hardening` from reviewed M03. No completion claim is valid without fresh render artifacts and full quality-gate output.

**Goal:** deliver reliable, cancellable, deterministic exports and prove the MVP against functional, visual, security and performance acceptance gates.

**Architecture:** API creates immutable RenderJobs against a Project revision; pg-boss dispatches to render workers; a locked render page uses the same evaluator/renderer as preview; Chromium captures exact frames; FFmpeg encodes and muxes audio; artifacts and metadata are stored atomically.

**Tech Stack:** Playwright Chromium, FFmpeg/ffprobe, pg-boss, PostgreSQL, S3-compatible storage, Vitest, Playwright E2E.

## Global Constraints

- Worker cannot render a mutable current project; only immutable revision IDs.
- Render page cannot access arbitrary network origins.
- Missing font/asset is a hard precheck failure, never silent fallback.
- Failed/cancelled jobs do not consume a successful-export quota.
- Test artifacts use synthetic content only.

---

### Task 19: Render preflight and immutable job model

**Files:**

- Create: `apps/api/src/db/migrations/0002_render_jobs.sql`, `apps/api/src/renders/render-types.ts`, `apps/api/src/renders/render-preflight.ts`, `apps/api/src/renders/render-repository.ts`, `apps/api/src/renders/render-service.ts`, `apps/api/src/routes/render-jobs.ts`
- Test: `apps/api/src/renders/render-preflight.test.ts`, `apps/api/src/renders/render-repository.integration.test.ts`, `apps/api/src/routes/render-jobs.integration.test.ts`

**Interfaces:**

- Routes: `POST /v1/render-jobs`, `GET /v1/render-jobs/:id`, `POST /v1/render-jobs/:id:cancel`.
- Idempotency key: revision ID + composition ID + export preset + engine version.
- Status: `queued | rendering | encoding | uploading | succeeded | failed | cancelled`.

- [ ] **Step 1: Write failing preflight tests**

Cover missing font/asset/audio, text overflow, unsupported transparency/format, invalid fps, frame limit, cancelled revision, duplicate idempotency key and valid MP4/WebM/PNG/SVG/JSON presets.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/api test -- render-preflight`

Expected: FAIL because preflight/job model are absent.

- [ ] **Step 3: Implement migration, preflight and job API**

Preflight returns all actionable findings in one response. Creating the same idempotent request returns the existing job, not a second row.

- [ ] **Step 4: Verify cancellation transitions**

Integration tests prove queued cancellation is immediate, terminal jobs cannot change, and active cancellation sets a durable request checked by Worker.

- [ ] **Step 5: Commit**

Run: `pnpm --filter @scenesvg/api test && pnpm --filter @scenesvg/api test:integration -- render`

Expected: PASS.

Run: `git add apps/api/src/db/migrations/0002_render_jobs.sql apps/api/src/renders apps/api/src/routes/render-jobs.ts`

Run: `git commit -m "feat(render): validate and queue immutable exports"`

---

### Task 20: Locked render page and exact frame capture

**Files:**

- Create: `apps/web/src/routes/render-frame.tsx`, `apps/web/src/features/render/render-frame-loader.ts`, `apps/web/src/features/render/font-barrier.ts`, `apps/web/src/features/render/asset-barrier.ts`
- Create: `apps/render-worker/src/browser/render-browser.ts`, `apps/render-worker/src/browser/capture-frame.ts`, `apps/render-worker/src/browser/network-policy.ts`
- Test: matching tests under web and render-worker
- Render test: `apps/render-worker/src/browser/capture-frame.integration.test.ts`

**Interfaces:**

- Internal route `/__render/:revisionId/:compositionId?frame=N&token=...`.
- Ready flag exactly `window.__SCENESVG_FRAME_READY__ = true`.
- `captureFrame(input): Promise<{path:string; sha256:string; width:number; height:number}>`.

- [ ] **Step 1: Write failing barrier tests**

Cover delayed font, rejected font, missing asset, invalid frame, token failure, ready only after final SVG layout and no ready on error.

- [ ] **Step 2: Write failing browser policy tests**

Allow only render origin and controlled asset origin; reject public HTTP(S), WebSocket, data-document navigation and file URLs.

- [ ] **Step 3: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- render-frame && pnpm --filter @scenesvg/render-worker test -- browser`

Expected: FAIL because route/barriers/capture are missing.

- [ ] **Step 4: Implement route and capture**

Page fetches exact revision with short-lived internal token, validates Project, waits explicit barriers, evaluates frame and renders in export mode. Worker waits ready flag with bounded timeout, then captures lossless PNG.

- [ ] **Step 5: Verify exact dimensions and blocked egress**

Run: `pnpm --filter @scenesvg/render-worker test:integration -- capture-frame`

Expected: PASS for all three ratios; test server records zero unapproved outbound requests.

- [ ] **Step 6: Commit**

Run: `git add apps/web/src/routes/render-frame.tsx apps/web/src/features/render apps/render-worker/src/browser`

Run: `git commit -m "feat(render): capture deterministic browser frames"`

---

### Task 21: FFmpeg encoding, audio mux, and artifact metadata

**Files:**

- Create: `apps/render-worker/src/media/ffmpeg.ts`, `apps/render-worker/src/media/ffprobe.ts`, `apps/render-worker/src/media/encode-video.ts`, `apps/render-worker/src/media/mux-audio.ts`, `apps/render-worker/src/media/export-preset.ts`, `apps/render-worker/src/media/artifact-metadata.ts`
- Infra: `infra/render/Dockerfile`, `infra/render/fonts.json`
- Test: matching unit tests and `apps/render-worker/src/media/encode-video.integration.test.ts`
- Fixture: `packages/test-fixtures/assets/synthetic-tone.wav`

**Interfaces:**

- `encodeVideo()` supports H.264 MP4 and VP9 WebM; transparent background only for WebM.
- Artifact metadata includes engine, Chromium, FFmpeg, codec config, revision hash, asset/font hashes, duration, dimensions and fps.

- [ ] **Step 1: Write failing command-construction tests**

Assert arguments as arrays rather than shell strings, exact pixel format, frame rate, color metadata, no unsafe user path interpolation, audio ducking inputs and cancellation signal forwarding.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/render-worker test -- media`

Expected: FAIL because media modules are absent.

- [ ] **Step 3: Implement bounded process runner and presets**

Spawn FFmpeg without a shell. Capture bounded stderr, propagate typed exit errors and terminate process group on cancellation.

- [ ] **Step 4: Write and pass integration encode test**

Encode a 3-second 1080×1920/30 synthetic project with tone audio, then use ffprobe to assert 90 video frames, one video track, one audio track, expected duration tolerance and codec/container.

- [ ] **Step 5: Verify container reproducibility**

Build Worker image twice and assert pinned base image digest, fixed font manifest and exact installed FFmpeg major version.

- [ ] **Step 6: Commit**

Run: `git add apps/render-worker/src/media infra/render packages/test-fixtures/assets pnpm-lock.yaml`

Run: `git commit -m "feat(render): encode versioned video artifacts"`

---

### Task 22: Worker orchestration, retry, cancellation, and recovery

**Files:**

- Create: `apps/render-worker/src/worker.ts`, `apps/render-worker/src/config.ts`, `apps/render-worker/src/jobs/render-job-handler.ts`, `apps/render-worker/src/jobs/progress.ts`, `apps/render-worker/src/jobs/cleanup.ts`, `apps/render-worker/src/storage/artifact-store.ts`
- Create: `apps/api/src/renders/render-queue.ts`
- Test: `apps/render-worker/src/jobs/render-job-handler.integration.test.ts`, `apps/render-worker/src/jobs/recovery.integration.test.ts`, `apps/api/src/renders/render-queue.integration.test.ts`

**Interfaces:**

- One handler performs `load → precheck → frames → encode → upload → finalize` with durable stage progress.
- Maximum automatic retries: two for transient errors; zero for validation, missing asset/font and unsupported format.

- [ ] **Step 1: Write failing state-machine tests**

Cover success, frame failure, encode failure, upload failure, cancel in every stage, transient retry, deterministic no-retry, duplicate delivery, Worker death and orphan cleanup.

- [ ] **Step 2: Prove failure**

Run: `pnpm --filter @scenesvg/render-worker test:integration -- render-job-handler recovery`

Expected: FAIL because job orchestration is absent.

- [ ] **Step 3: Implement queue and idempotent handler**

Each stage checks durable cancellation and existing artifacts. Finalization transaction changes job to succeeded only after object metadata is readable.

- [ ] **Step 4: Implement cleanup**

Temporary frames live in a per-job `mkdtemp` directory, are removed after success/failure, and are swept on startup if older than the configured threshold. Never target a broad directory.

- [ ] **Step 5: Verify crash recovery**

Kill Worker after 40% capture, start a new Worker, assert job resumes/restarts safely, produces one artifact and leaves no temp files.

- [ ] **Step 6: Commit**

Run: `git add apps/render-worker apps/api/src/renders/render-queue.ts`

Run: `git commit -m "feat(render): execute recoverable export jobs"`

---

### Task 23: Export UI and non-video artifacts

**Files:**

- Create: `apps/web/src/features/export/export-dialog.tsx`, `apps/web/src/features/export/preflight-results.tsx`, `apps/web/src/features/export/render-progress.tsx`, `apps/web/src/features/export/download-artifact.ts`
- Create: `apps/api/src/renders/non-video-export.ts`
- Test: matching unit/integration tests
- E2E: `apps/web/e2e/export.spec.ts`

**Interfaces:**

- UI presets exactly match Product Spec P0.
- Static SVG export calls `renderStaticSvg` at selected scene/frame.
- Project JSON export passes `ProjectSchema` after a download/upload round trip.
- PNG export captures the selected frame with the same render page.

- [ ] **Step 1: Write failing dialog tests**

Cover preset compatibility, estimated size warning, preflight grouping, actionable font/asset links, queued progress, cancellation, retry and failed quota rollback message.

- [ ] **Step 2: Write failing artifact tests**

Cover SVG no script/remote URL, JSON parse round trip, PNG dimensions and deterministic file names without user-controlled path separators.

- [ ] **Step 3: Prove failure**

Run: `pnpm --filter @scenesvg/web test -- export && pnpm --filter @scenesvg/api test -- non-video-export`

Expected: FAIL because export workflow is absent.

- [ ] **Step 4: Implement UI and exports**

Progress survives refresh by polling job state with backoff and abort control. Download uses server-provided safe filename and short-lived URL.

- [ ] **Step 5: Add E2E**

Export PNG, SVG and JSON; queue/cancel MP4; queue successful short MP4; verify downloaded types, dimensions and Project round trip.

- [ ] **Step 6: Verify and commit**

Run: `pnpm --filter @scenesvg/web test && pnpm --filter @scenesvg/web test:e2e -- export.spec.ts`

Expected: PASS.

Run: `git add apps/web/src/features/export apps/web/e2e/export.spec.ts apps/api/src/renders/non-video-export.ts`

Run: `git commit -m "feat(export): deliver validated project artifacts"`

---

### Task 24: Visual, security, performance, and release acceptance

**Files:**

- Create: `tests/e2e/fixtures/` with ten standard Project JSON fixtures
- Create: `tests/visual/render-visual.spec.ts`, `tests/security/svg-upload.spec.ts`, `tests/security/ai-patch.spec.ts`, `tests/performance/editor.performance.spec.ts`, `tests/performance/render.performance.spec.ts`
- Create: `scripts/verify-release.mjs`
- Modify: `.github/workflows/ci.yml`, root `package.json`
- Evidence: `docs/evidence/m04-release.md`, `docs/evidence/known-limitations.md`

**Interfaces:**

- `pnpm verify:release` runs all final gates and exits nonzero on any missing evidence/result.
- Ten fixtures cover Chinese/English, long text, all templates, all ratios, charts, SVG asset, audio/captions and reduced motion.

- [ ] **Step 1: Add ten schema-valid fixtures and failing release verifier**

Verifier must initially fail and list absent visual, security, performance and ffprobe reports by stable artifact name.

- [ ] **Step 2: Implement visual tests**

Capture frames 0/25/50/75/last percent for each fixture/ratio. Compare approved pixels and independently assert text bounds, node visibility and no overflow.

- [ ] **Step 3: Implement security tests**

Run the complete malicious SVG corpus through HTTP upload and render attempt; run AI patch escape/revision/tamper cases through HTTP, not only unit functions.

- [ ] **Step 4: Implement performance tests**

Measure 150-node scene playback, 20-scene scrubbing, autosave latency, API p95 under controlled load and 60-second 1080p render. Thresholds are exactly Product Spec §11.1; hardware metadata is included.

- [ ] **Step 5: Extend CI matrix**

Required jobs: static, unit, integration, Chromium E2E, WebKit preview, security, render, visual. Upload artifacts on failure and success with bounded retention.

- [ ] **Step 6: Run fresh final gate**

Run: `pnpm install --frozen-lockfile`

Run: `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`

Run: `pnpm test:e2e && pnpm test:security && pnpm test:render && pnpm test:visual`

Run: `pnpm verify:release`

Expected: every command exits 0; verifier reports all required evidence present.

- [ ] **Step 7: Record evidence and limitations**

`m04-release.md` contains exact versions, commands, exit codes, durations, coverage, artifact names and ffprobe summary. `known-limitations.md` may contain only Product Spec non-goals or explicitly approved deviations.

- [ ] **Step 8: Commit**

Run: `git add tests scripts/verify-release.mjs .github/workflows/ci.yml package.json docs/evidence/m04-release.md docs/evidence/known-limitations.md`

Run: `git commit -m "test(release): enforce MVP acceptance gates"`

## Milestone Verification

Run: `git status --short`

Expected: empty.

Run: `git log --oneline main..HEAD`

Expected: six focused Task commits.

Run `pnpm verify:release` again after the final commit. Review `git diff main...HEAD --stat` and inspect every unexpected file. Only a fresh passing result plus evidence artifacts permits the statement “MVP complete.”
