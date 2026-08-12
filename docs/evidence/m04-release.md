# M04 render, export and release evidence

Date: 2026-08-12 (Asia/Shanghai)

## Runtime and toolchain

- Node.js 24.18.0
- pnpm 11.20.0
- Playwright 1.62.1, Chromium headless shell 151.0.7922.34
- FFmpeg / ffprobe 6.1.1-3ubuntu5
- PostgreSQL test server 16.14 on `127.0.0.1:55432`
- Render container base: Ubuntu 24.04 AMD64 manifest `sha256:52df9b1ee71626e0088f7d400d5c6b5f7bb916f8f0c82b474289a4ece6cf3faf`

## Task evidence

- Task 19 immutable RenderJob, preflight, workspace isolation and cancellation: API unit and PostgreSQL integration suites pass.
- Task 20 exact Chromium capture: portrait first/middle/last, landscape and square frames retained under `test-results/render/task20`; unapproved network requests are zero.
- Task 21 video encoding: `synthetic-3s.mp4` contains 90 H.264 1080x1920 frames and AAC audio; `ffprobe.json` is retained under `test-results/render/task21`.
- Task 22 pg-boss orchestration: success, stage failures, six-stage cancellation, two retries, deterministic no-retry, duplicate delivery, simulated worker death and orphan cleanup pass.
- Task 23 export UI: Project JSON Schema round trip, static safe SVG, exact 1080x1920 PNG, MP4 queue/cancel/retry/success and desktop/narrow screenshots pass.
- Task 24 release fixtures: exactly 10 schema-valid projects cover all 12 templates, all three ratios, Chinese/English and long text, three semantic chart types, a controlled SVG asset, audio/captions, reduced motion and the 20-scene soft limit.
- Task 24 visual review rejected the first green structural run, then corrected SVG text to top-edge semantics, added word-aware CJK/Latin/grapheme-safe wrapping, fitted long list titles and normalized line/radial chart geometry before the pixel baselines were approved.

## Release acceptance

The final gate runs after the last source change. Required commands and acceptance summaries:

- `pnpm install --frozen-lockfile`: exit 0.
- `pnpm format:check && pnpm lint && pnpm typecheck && pnpm test && pnpm build`: exit 0.
- `pnpm test:e2e`: 11 tests pass in 10.8 s: 10 Chromium editor/export/performance workflows and one WebKit preview smoke test. Desktop and narrow screenshots are retained.
- `pnpm test:security`: 15 sanitizer tests, 16 HTTP upload/AI-patch integration tests and 4 release security tests pass. All 10 malicious SVG uploads are rejected before the render store; stale revision, target escape and root tamper are rejected through HTTP.
- `pnpm test:render`: 21 worker integration tests plus 2 release/render-performance tests pass. Capture, H.264/AAC integration and retained artifacts are verified.
- `pnpm test:visual`: 10 fixtures × 5 checkpoints = 50 approved Chromium pixel hashes pass; 311 rendered node bounds are independently checked for visibility and overflow.
- `pnpm test:performance`: the controlled local report records 150 nodes × 20 scenes, 1,800 playback frames, 100 concurrent-batched API requests and a real 1,800-frame 60-second H.264 encode. Browser first interaction is 1,092.78 ms median, scene switch p95 101.36 ms, scrub p95 0.10 ms and autosave 1,734.16 ms. API p95 is 9.73 ms. The latest 60-second 1080x1920/30fps run completes evaluator plus encoding in 2,878.51 ms. Every report includes hardware metadata.
- `pnpm verify:release`: reports `RELEASE_ACCEPTED fixtures=10 evidence=18` and exits 0.

The performance values above are controlled acceptance measurements on the recorded hardware, not a claim about an unmeasured production fleet percentile.

## Artifacts

- `test-results/release/visual-report.json`
- `test-results/release/visual-pixel-report.json`
- `test-results/release/security-report.json`
- `test-results/release/editor-performance.json`
- `test-results/release/editor-ui-performance.json`
- `test-results/release/api-performance.json`
- `test-results/release/render-performance.json`
- `test-results/render/release/release-60s-1080p.mp4`
- `test-results/render/release/release-60s-ffprobe.json`
- `test-results/render/task20/portrait-first.png`
- `test-results/render/task20/portrait-middle.png`
- `test-results/render/task20/portrait-last.png`
- `test-results/render/task21/ffprobe.json`
- `test-results/web/m04-export-desktop.png`
- `test-results/web/m04-export-narrow.png`

Generated test artifacts are intentionally ignored by Git and are uploaded by CI with bounded retention.
