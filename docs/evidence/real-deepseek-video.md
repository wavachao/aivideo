# Real DeepSeek narrated-video acceptance

Date: 2026-08-12  
Branch: `codex/video-visual-quality`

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
  --output artifacts/generated-video-final \
  --duration 30 \
  --ratio 16:9 \
  --use-case "产品叙事" \
  --audience "需要高质量视频的产品与创意团队" \
  --goal "呈现结构化、可编辑且专业的视频创作方式" \
  --language zh-CN \
  --style editorial \
  --brand paper \
  --speech-rate +8%
```

Exit code: `0`.

## Result

- Story plan: 7 independently generated scenes.
- Semantic templates: `hook-title`, `three-point-list`, `quote`, `process`,
  `icon-grid`, `comparison`, and `cta`.
- Narration-safe duration: 2,633 frames at 30 fps (87.77 seconds). The requested
  30-second target was extended because the generated narration was longer;
  no sentence was truncated.
- Video: 1920×1080 H.264 High, yuv420p, BT.709.
- Audio: AAC LC, 24 kHz mono.
- Video duration: 87.77 seconds.
- Audio duration: 87.77 seconds.
- Artifact size: 1,813,277 bytes.
- Video SHA-256:
  `0d4e573bf7236b7475fe0f4cb76c0854fcaf14bf427425b66eba30d5217855a0`.
- FFmpeg decoded the complete file with exit code `0`.
- Audio scan: mean `-19.7 dB`, peak `-2.1 dB`.
- Secret scan against the configured API key: passed.
- First, middle, and last evidence-frame hashes are distinct.
- Scene-center contact sheet visually inspected: all seven scenes contain
  legible content; no blank scene, generic numbered placeholder, or repeated
  one-layout-for-all fallback remains.
- Frame-zero inspection passed: the hook title and supporting copy are already
  legible while the restrained fade completes.

The machine-readable evidence is written to
`artifacts/generated-video-final/report.json`; the final Project Scene Graph and
validated story plan are written beside it. Generated media is intentionally
ignored by Git because it may contain user-authorized source content and
provider-derived narration.

## Deterministic rendering boundary

Every captured frame is produced by `evaluateFrame` from `@scenesvg/timeline`
and then by `renderStaticSvg` from `@scenesvg/svg-renderer`. Preview and export
therefore consume the same Project Scene Graph and evaluator. The generated
project, exact frame count, video hash, media probe, and first/middle/last frame
artifacts are retained together for reproduction and audit.
