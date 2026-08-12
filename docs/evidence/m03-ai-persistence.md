# M03 AI & Persistence Evidence

Date: 2026-08-12

Branch: `codex/m03-ai-persistence`

Runtime: Node.js `v24.18.0`, pnpm `11.20.0`

## Delivered contracts

- PostgreSQL-backed Project snapshots and immutable revisions with workspace isolation, soft deletion and optimistic concurrency.
- S3-compatible asset intake with server-side proxying, MIME and size validation, SHA-256 content addressing and signed reads.
- Structured AI provider boundary with redacted errors, deterministic fake responses and no model-produced markup execution.
- Story-plan review, per-scene generation/retry and safe-template fallback while preserving the Project Scene Graph as business source of truth.
- Immutable, expiring AI patch previews bound to workspace, project, base revision and exact target IDs. Apply reloads the server copy and persists a single AI revision.
- A command-based AI edit preview with accept-all, reject-all and independent operation selection, plus two-second autosave and explicit reload/save-copy conflict recovery.

## Database and migration evidence

- PostgreSQL server: `16.14 (Ubuntu 16.14-0ubuntu0.24.04.1)` on the isolated `127.0.0.1:55432` test instance.
- Migration: `apps/api/src/db/migrations/0001_projects.sql`.
- Migration SHA-256: `02f1bf53e6f114134e5fa82cbbcfcafca01bcb558de45cac58963fbe5cc8765a`.
- The final integration run recreates/applies the migration and passes six files with 24 tests, including revision provenance `source = ai`, cross-workspace denial and stale-revision rejection.

## Patch security evidence

The security suite contains ten required hostile categories: sibling escape, parent escape, missing target, locked target, asset injection, scene deletion, stale revision, expired preview, tampered preview ID and atomic rollback. Additional checks cover locked/missing scenes, undeclared targets, cross-workspace/project reads, immutable-store collisions, tampered server records and invalid animation operations.

Preview operations are parsed through the strict patch schema, checked against the exact allowed target set, applied to a clone and reparsed through `ProjectSchema`. A later invalid operation therefore rejects the whole patch and leaves the input Project deeply equal to its pre-apply value. Endpoint tests also prove that apply accepts only an empty body, so client-supplied operations cannot replace the server preview.

## Deterministic provider and privacy evidence

`FakeAiProvider` exposes `networkRequestCount = 0`; its provider test exercises scene and patch calls and asserts the count remains zero. Patch-preview tests also prove that provider reasoning, expected-change prose, warnings and the private user instruction are absent from the client response. API error tests reject provider messages and return only stable error codes and controlled copy.

## Browser and responsive evidence

The Playwright AI scenario selects three layers, previews a stagger patch, proves the fourth layer is unchanged, accepts the batch, undoes/redoes it as one command, waits for autosave, edits the stale copy in a second page and verifies the named save-conflict dialog before saving a copy.

Reviewed screenshots:

- `test-results/web/m03-ai-patch-desktop.png` at 1440x1000.
- `test-results/web/m03-ai-patch-narrow.png` at 820x1180.

The desktop and narrow layouts keep the canvas, selected layers, AI instruction surface and autosave status visible without exposing raw patch JSON.

## TDD record

- Patch-core red run: eight tests failed because patch validation/application modules did not yet exist.
- API red run: route tests failed on the missing AI patch route module.
- Web red run: AI edit, autosave and conflict tests failed on the three missing feature modules.
- Green focused runs after implementation: AI core 45/45, API unit 22/22, API integration 24/24 and web 67/67 before the final parent-escape fixture and milestone gate.

## Final M03 gate

| Command | Exit | Summary |
| --- | ---: | --- |
| `pnpm format:check` | 0 | All repository files match Prettier. |
| `pnpm lint` | 0 | All Turbo lint tasks pass. |
| `pnpm typecheck` | 0 | All strict TypeScript tasks pass. |
| `pnpm test` | 0 | All package unit suites and enforced coverage thresholds pass. |
| `pnpm build` | 0 | All workspace production builds pass. |
| `pnpm test:e2e` | 0 | Seven Chromium workflows pass, including AI patch/save and existing editor regressions. |
| `pnpm test:security` | 0 | SVG asset allowlist and hostile-fixture suite pass. |

All results above are from the final gate recorded after the last behavior change.
