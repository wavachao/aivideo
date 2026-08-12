# ADR 0001: Pluggable AI and speech providers

- Status: Accepted
- Date: 2026-08-12

## Context

The implemented MVP used a deterministic fake AI provider and did not synthesize narration. A real video pipeline needs model-authored structured story plans and server-side speech while preserving the Scene Graph, schema, privacy and deterministic-rendering boundaries.

The first acceptance configuration uses an OpenAI-compatible model endpoint and a zero-API-fee speech implementation, but neither choice may become a business-layer dependency.

## Decision

1. Text generation remains behind `AiProvider`. The first network implementation speaks the OpenAI Chat Completions JSON protocol and receives base URL, model and secret only from server environment configuration.
2. Speech generation is behind `SpeechProvider`. The first development and acceptance adapter invokes the independently installed `edge-tts` command. Production deployments may replace it with an officially licensed cloud or self-hosted adapter.
3. `edge-tts` is not bundled into the Node runtime and is not represented as having guaranteed commercial-use terms. It is a development/acceptance dependency only.
4. Narration is passed through a private temporary UTF-8 file, never a process argument. Logs contain segment IDs, hashes, duration and stable error codes, never full narration or credentials.
5. Long narration is synthesized per scene. Each output is probed before use; scene timing is derived from verified audio duration and integer project frames.
6. Provider output remains `unknown` until Zod validation. No provider may author or execute arbitrary SVG, markup, scripts or asset URLs.
7. API credentials stay outside Project JSON, browser bundles, artifacts and version control.

## Consequences

- DeepSeek, other OpenAI-compatible endpoints and future native protocol adapters can coexist without changing story, scene or patch services.
- Free local/development narration is possible, while production licensing and availability remain an explicit deployment choice.
- Rendering gains a small external runtime requirement for the selected speech adapter, but failure is detectable before frame capture and does not produce a silent or partial success artifact.
