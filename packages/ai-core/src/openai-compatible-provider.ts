import { templateIds } from "@scenesvg/templates";
import { z } from "zod";

import { STORY_PLAN_PROMPT_CONTRACT } from "./prompt-contract.js";
import {
  AiProviderError,
  type AiProvider,
  type PatchGenerationRequest,
  type SceneGenerationRequest,
  type StoryPlanRequest,
} from "./provider.js";

type FetchLike = (input: string | URL, init?: RequestInit) => Promise<Response>;

export interface OpenAiCompatibleProviderConfig {
  readonly baseUrl: string;
  readonly apiKey: string;
  readonly model: string;
  readonly timeoutMs?: number;
  readonly maxTokens?: number;
}

const CompletionSchema = z.looseObject({
  choices: z
    .array(
      z.looseObject({
        message: z.looseObject({ content: z.string().min(1) }),
      }),
    )
    .min(1),
});

const endpoint = (baseUrl: string) =>
  `${baseUrl.replace(/\/+$/u, "")}/chat/completions`;

const storyShape =
  "Required shape: {id,audience,goal,language,fps,targetDurationFrames,sourceFacts:[{id,text,needsVerification}],scenes:[{id,purpose,screenText,narration,visualStructure,durationFrames,sourceFactIds,locked}]}. Use 2-20 scenes, globally unique ASCII IDs matching ^[A-Za-z0-9][A-Za-z0-9._-]*$, valid purpose values, and make scene durationFrames sum exactly to targetDurationFrames. visualStructure must be exactly one available template ID, never a prose description.";
const slotContracts =
  "Slot contracts: hook-title: title, eyebrow, subtitle. kpi: label, value, context. three-point-list: title, item1, item2, item3. comparison, timeline, process: title, subtitle, item1, item2, item3. quote: title, quote, author. bar-chart, line-chart, donut-chart: title, label, labels as comma-separated text, values as a numeric array. icon-grid: title, subtitle, item1, item2, item3, label. cta: title, cta, subtitle. Populate every listed visual slot with concise, story-grounded copy. Never use generic filler such as Step 1, Feature, Lorem ipsum, or repeated title text.";

const systemPrompt = (operation: "story" | "scene" | "patch") => {
  const safety =
    "Return one JSON object only. Never return or author SVG, XML, HTML, CSS, JavaScript, URLs, or markdown fences.";
  if (operation === "story")
    return `${safety}\nYou are a senior motion-design director. Build a coherent, high-retention storyboard grounded only in supplied facts. Use purposeful pacing, concise on-screen copy, and narration that sounds natural aloud. Every scene must reference source fact IDs. Output must satisfy this contract: ${JSON.stringify(STORY_PLAN_PROMPT_CONTRACT)}. ${storyShape}`;
  if (operation === "scene")
    return `${safety}\nChoose the strongest semantic template for the requested scene and populate only its editable slots. Available template IDs: ${templateIds.join(", ")}. ${slotContracts} Output example: {"templateId":"hook-title","slots":{"eyebrow":"CONTEXT","title":"A concise title","subtitle":"One supporting sentence"}}.`;
  return `${safety}\nCreate a minimal revision-safe JSON patch for only the allowed target IDs. Output must use the supplied baseRevision and targetIds and must not modify project roots or locked nodes.`;
};

const userPrompt = (
  operation: "story" | "scene" | "patch",
  input: StoryPlanRequest | SceneGenerationRequest | PatchGenerationRequest,
) =>
  `Operation: ${operation}. Produce JSON for this validated input:\n${JSON.stringify(input)}`;

const statusError = (status: number): AiProviderError => {
  if (status === 401 || status === 403)
    return new AiProviderError("AUTHENTICATION_FAILED");
  if (status === 429) return new AiProviderError("RATE_LIMITED");
  return new AiProviderError("UNAVAILABLE");
};

export class OpenAiCompatibleProvider implements AiProvider {
  readonly #url: string;
  readonly #apiKey: string;
  readonly #model: string;
  readonly #timeoutMs: number;
  readonly #maxTokens: number;
  readonly #fetch: FetchLike;

  constructor(
    config: OpenAiCompatibleProviderConfig,
    fetcher: FetchLike = fetch,
  ) {
    this.#url = endpoint(config.baseUrl);
    this.#apiKey = config.apiKey;
    this.#model = config.model;
    this.#timeoutMs = config.timeoutMs ?? 60_000;
    this.#maxTokens = config.maxTokens ?? 16_000;
    this.#fetch = fetcher;
  }

  generateStoryPlan(input: StoryPlanRequest): Promise<unknown> {
    return this.#complete("story", input);
  }

  generateScene(input: SceneGenerationRequest): Promise<unknown> {
    return this.#complete("scene", input);
  }

  generatePatch(input: PatchGenerationRequest): Promise<unknown> {
    return this.#complete("patch", input);
  }

  async #complete(
    operation: "story" | "scene" | "patch",
    input: StoryPlanRequest | SceneGenerationRequest | PatchGenerationRequest,
  ): Promise<unknown> {
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      controller.abort();
    }, this.#timeoutMs);
    try {
      const response = await this.#fetch(this.#url, {
        method: "POST",
        headers: {
          authorization: `Bearer ${this.#apiKey}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          model: this.#model,
          messages: [
            { role: "system", content: systemPrompt(operation) },
            { role: "user", content: userPrompt(operation, input) },
          ],
          response_format: { type: "json_object" },
          max_tokens: this.#maxTokens,
        }),
        signal: controller.signal,
      });
      if (!response.ok) throw statusError(response.status);
      const completion = CompletionSchema.safeParse(await response.json());
      const content = completion.success
        ? completion.data.choices[0]?.message.content
        : undefined;
      if (content === undefined) throw new AiProviderError("UNAVAILABLE");
      try {
        return JSON.parse(content) as unknown;
      } catch {
        throw new AiProviderError("UNAVAILABLE");
      }
    } catch (error) {
      if (error instanceof AiProviderError) throw error;
      if (
        controller.signal.aborted ||
        (error instanceof DOMException && error.name === "AbortError")
      )
        throw new AiProviderError("TIMEOUT");
      throw new AiProviderError("UNAVAILABLE");
    } finally {
      clearTimeout(timeout);
    }
  }
}
