import { afterEach, describe, expect, it, vi } from "vitest";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import type { StoryPlan } from "@scenesvg/schema";

import { AiProviderError, OpenAiCompatibleProvider } from "./index.js";
import type { StoryPlanRequest } from "./index.js";

const request: StoryPlanRequest = {
  projectId: "project-provider-test",
  sourceText:
    "SceneSVG turns a source script into a reviewable storyboard and editable vector scenes without executing model-authored markup.",
  audience: "Product teams",
  goal: "Explain the deterministic workflow",
  language: "en-US",
  fps: 30,
  targetDurationFrames: 900,
};

const storyPlan: StoryPlan = {
  id: "story-provider-test",
  audience: request.audience,
  goal: request.goal,
  language: request.language,
  fps: request.fps,
  targetDurationFrames: request.targetDurationFrames,
  sourceFacts: [
    {
      id: "fact-provider-test",
      text: request.sourceText,
      needsVerification: false,
    },
  ],
  scenes: [
    {
      id: "scene-provider-hook",
      purpose: "Hook",
      screenText: "A deterministic hook",
      narration: "Start with one clear promise.",
      visualStructure: "hook-title",
      durationFrames: 450,
      sourceFactIds: ["fact-provider-test"],
      locked: false,
    },
    {
      id: "scene-provider-summary",
      purpose: "Summary",
      screenText: "A structured result",
      narration: "End with one memorable takeaway.",
      visualStructure: "three-point-list",
      durationFrames: 450,
      sourceFactIds: ["fact-provider-test"],
      locked: false,
    },
  ],
};

const response = (content: string, status = 200) =>
  new Response(JSON.stringify({ choices: [{ message: { content } }] }), {
    status,
    headers: { "content-type": "application/json" },
  });

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

const requestBody = (init: RequestInit | undefined): string => {
  if (typeof init?.body !== "string") throw new Error("Expected JSON body.");
  return init.body;
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OpenAiCompatibleProvider", () => {
  it("sends a model-neutral JSON request to the configured endpoint", async () => {
    const fetcher = vi.fn<FetchLike>(() =>
      Promise.resolve(response('{"id":"story-result"}')),
    );
    const provider = new OpenAiCompatibleProvider(
      {
        baseUrl: "https://models.example/v1",
        apiKey: "provider-secret",
        model: "model-a",
        timeoutMs: 5_000,
        maxTokens: 8_000,
      },
      fetcher,
    );

    await expect(provider.generateStoryPlan(request)).resolves.toEqual({
      id: "story-result",
    });
    expect(fetcher).toHaveBeenCalledOnce();
    const [url, init] = fetcher.mock.calls[0] ?? [];
    expect(url).toBe("https://models.example/v1/chat/completions");
    expect(init?.headers).toMatchObject({
      authorization: "Bearer provider-secret",
      "content-type": "application/json",
    });
    const body = JSON.parse(requestBody(init)) as Record<string, unknown>;
    expect(body).toMatchObject({
      model: "model-a",
      response_format: { type: "json_object" },
      max_tokens: 8_000,
    });
    expect(body).not.toHaveProperty("thinking");
    expect(JSON.stringify(body)).not.toContain("provider-secret");
    expect(JSON.stringify(body)).toContain("JSON");
    expect(JSON.stringify(body)).toContain("ASCII IDs matching");
    expect(JSON.stringify(body)).toContain(
      "visualStructure must be exactly one available template ID",
    );
  });

  it.each([
    [401, "AUTHENTICATION_FAILED"],
    [403, "AUTHENTICATION_FAILED"],
    [429, "RATE_LIMITED"],
    [503, "UNAVAILABLE"],
  ] as const)(
    "maps HTTP %s to %s without leaking response text",
    async (status, code) => {
      const fetcher = vi.fn<FetchLike>(() =>
        Promise.resolve(new Response("upstream-secret-details", { status })),
      );
      const provider = new OpenAiCompatibleProvider(
        {
          baseUrl: "https://models.example",
          apiKey: "provider-secret",
          model: "model-a",
        },
        fetcher,
      );

      const error = await provider
        .generateStoryPlan(request)
        .catch((value: unknown) => value);
      expect(error).toBeInstanceOf(AiProviderError);
      expect(error).toMatchObject({ code, message: code });
      expect(String(error)).not.toContain("upstream-secret-details");
      expect(String(error)).not.toContain("provider-secret");
    },
  );

  it("rejects empty or malformed model JSON as unavailable", async () => {
    const fetcher = vi.fn<FetchLike>(() =>
      Promise.resolve(response("not-json")),
    );
    const provider = new OpenAiCompatibleProvider(
      {
        baseUrl: "https://models.example",
        apiKey: "provider-secret",
        model: "model-a",
      },
      fetcher,
    );

    await expect(provider.generateStoryPlan(request)).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
  });

  it("uses the same adapter for scene and patch JSON operations", async () => {
    const fetcher = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(
        response('{"templateId":"quote","slots":{"quote":"Safe"}}'),
      )
      .mockResolvedValueOnce(
        response('{"baseRevision":0,"targetIds":[],"operations":[]}'),
      );
    const provider = new OpenAiCompatibleProvider(
      {
        baseUrl: "https://models.example/",
        apiKey: "provider-secret",
        model: "model-b",
      },
      fetcher,
    );

    await expect(
      provider.generateScene({
        projectId: "project-provider-test",
        storyPlan,
        sceneId: "scene-provider-hook",
      }),
    ).resolves.toMatchObject({ templateId: "quote" });
    const project = createMinimalProject();
    await expect(
      provider.generatePatch({
        project,
        instruction: "Make the selected title shorter",
        baseRevision: project.revision,
        targetIds: [],
      }),
    ).resolves.toMatchObject({ operations: [] });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(requestBody(fetcher.mock.calls[0]?.[1])).toContain(
      "Available template IDs",
    );
    expect(requestBody(fetcher.mock.calls[0]?.[1])).toContain(
      "three-point-list: title, item1, item2, item3",
    );
    expect(requestBody(fetcher.mock.calls[0]?.[1])).toContain(
      "Populate every listed visual slot",
    );
    expect(requestBody(fetcher.mock.calls[0]?.[1])).toContain(
      "Never use generic filler",
    );
    expect(requestBody(fetcher.mock.calls[1]?.[1])).toContain("revision-safe");
  });

  it("maps invalid completion envelopes and network failures to unavailable", async () => {
    const fetcher = vi
      .fn<FetchLike>()
      .mockResolvedValueOnce(new Response('{"choices":[]}', { status: 200 }))
      .mockRejectedValueOnce(new TypeError("network details"));
    const provider = new OpenAiCompatibleProvider(
      {
        baseUrl: "https://models.example",
        apiKey: "provider-secret",
        model: "model-a",
      },
      fetcher,
    );

    await expect(provider.generateStoryPlan(request)).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
    await expect(provider.generateStoryPlan(request)).rejects.toMatchObject({
      code: "UNAVAILABLE",
    });
  });

  it("maps an aborted request to the stable timeout code", async () => {
    const fetcher = vi.fn<FetchLike>(
      (_url, init) =>
        new Promise<Response>((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("aborted", "AbortError"));
          });
        }),
    );
    const provider = new OpenAiCompatibleProvider(
      {
        baseUrl: "https://models.example",
        apiKey: "provider-secret",
        model: "model-a",
        timeoutMs: 1,
      },
      fetcher,
    );

    await expect(provider.generateStoryPlan(request)).rejects.toMatchObject({
      code: "TIMEOUT",
    });
  });
});
