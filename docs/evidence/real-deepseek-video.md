# Real DeepSeek narrated-video acceptance

Date: 2026-08-12  
Branch: `codex/real-video-pipeline`

## Scope

This acceptance run used the repository's public generation command with the
user-authorized `examples/scenesvg-demo.zh-CN.txt` source. It did not use the
fake AI provider, scripted model responses, synthetic narration, repeated
placeholder frames, or a fake MP4 payload.

The local `.env` selected:

- AI provider: `openai-compatible`
- API base URL: `https://api.deepseek.com`
- Model: `deepseek-v4-flash`
- Speech provider: `edge-command`
- Voice: `zh-CN-XiaoxiaoNeural`

No API key is present in this document or any generated artifact.

## Command

```bash
pnpm video:generate -- \
  --script examples/scenesvg-demo.zh-CN.txt \
  --output artifacts/generated-video \
  --duration 30 \
  --ratio 16:9 \
  --style editorial \
  --brand midnight
```

Exit code: `0`.

## Result

- Story plan: 8 independently generated scenes.
- Semantic templates: `hook-title`, `comparison`, `process`,
  `three-point-list`, `timeline`, `icon-grid`, `quote`, and `cta`.
- Narration-safe duration: 2,418 frames at 30 fps (80.6 seconds). The requested
  30-second target was extended because the generated narration was longer;
  no sentence was truncated.
- Video: 1920×1080 H.264 High, yuv420p, BT.709.
- Audio: AAC LC, 24 kHz mono.
- Video duration: 80.6 seconds.
- Audio duration: 80.6 seconds.
- Artifact size: 1,600,569 bytes.
- Video SHA-256:
  `c71d7084a779d1f4c115900f52032a9750727c4c287f94bbe69c15d794ab8c4c`.
- FFmpeg decoded the complete file with exit code `0`.
- Audio scan: mean `-19.7 dB`, peak `-1.6 dB`.
- Secret scan against the configured API key: passed.
- First, middle, and last evidence-frame hashes are distinct.

The machine-readable evidence is written to
`artifacts/generated-video/report.json`; the final Project Scene Graph and
validated story plan are written beside it. Generated media is intentionally
ignored by Git because it may contain user-authorized source content and
provider-derived narration.

## Deterministic rendering boundary

Every captured frame is produced by `evaluateFrame` from `@scenesvg/timeline`
and then by `renderStaticSvg` from `@scenesvg/svg-renderer`. Preview and export
therefore consume the same Project Scene Graph and evaluator. The generated
project, exact frame count, video hash, media probe, and first/middle/last frame
artifacts are retained together for reproduction and audit.
