# M02 Editor Workflow Evidence

Date: 2026-08-09

Branch: `codex/m02-editor`

Runtime: Node.js `v24.18.0`, pnpm `11.20.0`

## Delivered workflow

- Accessible local project wizard with deterministic Project creation and local persistence.
- Command-based editing with exact undo/redo for scene order, canvas transforms, inspector edits, layer actions and animation tracks.
- One SVG canvas pipeline shared with the deterministic frame evaluator; no second preview representation.
- Semantic timeline with 11 animation presets, integer-frame playback and reduced-motion preview behavior.
- Twelve structured templates, semantic chart data and responsive 9:16, 16:9 and 1:1 layouts.
- Composition-specific layout overrides keyed by `{compositionId,nodeId}` without copying scene content.
- Local audio metadata and frame-based captions; audio binary is deliberately not persisted in M02.
- Local Project JSON export without executing or injecting model-produced markup.

## TDD and interaction evidence

Task 12 began with failing tests for the missing nine templates, audio/caption schema and composition controls. The portrait comparison test also first failed with three horizontal card positions, then passed after the layout became ratio-aware.

The final unit run contains 245 passing behavior tests across the tested packages:

| Package | Tests | Branch coverage |
| --- | ---: | ---: |
| `@scenesvg/schema` | 48 | 90.54% |
| `@scenesvg/timeline` | 48 | 95.10% |
| `@scenesvg/svg-renderer` | 20 | 94.52% |
| `@scenesvg/templates` | 51 | 93.33% |
| `@scenesvg/editor-store` | 27 | 96.42% |
| `@scenesvg/web` | 51 | 75.69% |

The full Playwright suite passed 5/5 Chromium scenarios. It covers keyboard project creation, reversible canvas drag, keyboard inspector editing, frame-exact timeline behavior and the complete local editor workflow.

## Responsive visual evidence

The final editor-workflow scenario seeks to frame 30 so the applied title animation is visible, then captures:

- `test-results/web/m02-editor-desktop.png` at 1440×1000.
- `test-results/web/m02-editor-tablet.png` at 820×1180.

Both screenshots were visually reviewed. The portrait composition uses vertically stacked comparison cards inside the safe layout, and the tablet timeline groups template, audio and caption controls without horizontal clipping.

## Final M02 gate

| Command | Exit | Summary |
| --- | ---: | --- |
| `pnpm format:check` | 0 | All matched files use Prettier formatting. |
| `pnpm lint` | 0 | 17/17 Turbo tasks successful. |
| `pnpm typecheck` | 0 | 17/17 Turbo tasks successful. |
| `pnpm test` | 0 | All package suites passed with enforced coverage thresholds. |
| `pnpm build` | 0 | 11/11 workspace builds successful. |
| `pnpm test:e2e` | 0 | 5/5 Chromium tests passed in 6.7 seconds. |

The production build reports a non-failing 564.48 kB main-chunk warning. Code splitting is deferred to release hardening and recorded in `docs/follow-ups.md`.

## Product Spec boundaries retained

- No generative video model or arbitrary user JavaScript/SVG script execution.
- No complete audio workstation; binary persistence, mixing and processing wait for later milestones.
- No dynamic SVG runtime or Lottie export, which are P1 capabilities.
- No real-time multi-user cursors, plugin SDK, template marketplace or other P1/P2 collaboration and extensibility features.
