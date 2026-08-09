# M01 Foundation & Scene Engine Evidence

Date: 2026-08-09

Branch: `codex/m01-foundation`

Runtime: Node.js `v24.18.0`, pnpm `11.20.0`

## Delivered contracts

- Versioned Project, StoryPlan and AI patch schemas with stable validation codes.
- Pure deterministic frame evaluation for all ten P0 animatable properties.
- Safe React SVG rendering for all ten node types without raw markup insertion.
- Responsive Hook title, KPI and three-point-list templates for 9:16, 16:9 and 1:1.
- A synthetic golden project covering three scenes, three aspect ratios, brand tokens, all node types and every animation property.

## Golden fixture review

Fixture: `packages/test-fixtures/src/golden-project.ts`

Snapshots: `packages/svg-renderer/src/__snapshots__/golden.integration.test.tsx.snap`

The 15 snapshots were reviewed after generation:

| Frames | Expected scene | Reviewed behavior |
| --- | --- | --- |
| 0, 44 | `golden-scene-1` | Position settles, scale/rotation normalize, opacity enters, fill/stroke resolve and hostile title remains escaped text. |
| 89 | `golden-scene-2` | Line dash and path progress interpolate, icon remains controlled path data, chart colors resolve from brand tokens. |
| 134, 179 | `golden-scene-3` | Mask references local SVG IDs and image references only `asset://asset-golden-image`. |

Portrait, landscape and square snapshots have root dimensions `1080×1920`, `1920×1080` and `1080×1080`. Every snapshot is free of `NaN`, `undefined`, remote asset URLs, `script`, `foreignObject` and `iframe`.

## Final clean-cache gate

Environment for test commands: `TZ=UTC`, `TMPDIR=/tmp`, `TMP=/tmp`, `TEMP=/tmp`.

| Command | Exit | Summary |
| --- | ---: | --- |
| `pnpm install --frozen-lockfile` | 0 | Lockfile unchanged; all 12 workspace projects already up to date. |
| `pnpm format:check` | 0 | All matched files use Prettier formatting. |
| `pnpm lint` | 0 | 14/14 tasks successful with cache cold. |
| `pnpm typecheck` | 0 | 14/14 tasks successful. |
| `pnpm test` | 0 | Schema 47, timeline 47, SVG renderer 19 and templates 20 tests passed; 133 behavior tests total. |
| `pnpm build` | 0 | 11/11 package and application builds successful. |

## Coverage

Coverage was produced by the final `pnpm test` run.

| Core package | Statements | Branches | Functions | Lines |
| --- | ---: | ---: | ---: | ---: |
| `@scenesvg/schema` | 100% | 98.33% | 100% | 100% |
| `@scenesvg/timeline` | 99.01% | 95.48% | 100% | 98.98% |
| `@scenesvg/svg-renderer` | 100% | 96.61% | 100% | 100% |
| `@scenesvg/templates` | 98.74% | 91.56% | 100% | 98.63% |

## Determinism and security evidence

- Timeline tests passed under both `TZ=UTC` and `TZ=Asia/Shanghai` with identical 46-test results before the chart-color extension; the final timeline suite contains 47 passing tests.
- Repeated frame evaluation is deeply equal across 100 runs.
- Renderer tests prove hostile text is escaped and uncontrolled asset/local SVG references are rejected.
- Golden integration evaluates five percentage frames for each composition and locks the output in 15 repository snapshots.

## CI

`.github/workflows/ci.yml` uses Node from `.nvmrc`, pnpm `11.20.0`, frozen installation and separate format, lint, typecheck, test-with-coverage and build steps. Only the pnpm store is configured for dependency caching; snapshots remain repository state.

## Commit boundary note

The milestone branch was based on the pre-existing executable-spec commit `13afd27`. Therefore `13afd27..HEAD` is the authoritative six-Task M01 commit range; `main..HEAD` also includes that earlier spec commit.
