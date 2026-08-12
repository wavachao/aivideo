export interface VideoEnvironment {
  readonly ai: {
    readonly baseUrl: string;
    readonly model: string;
    readonly apiKey: string;
    readonly timeoutMs: number;
    readonly maxTokens: number;
  };
  readonly speech: {
    readonly command: string;
    readonly voice: string;
  };
}

const boundedInteger = (
  value: string | undefined,
  fallback: number,
  minimum: number,
  maximum: number,
) => {
  const parsed = Number(value ?? fallback);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum)
    throw new Error("VIDEO_PROVIDER_CONFIG_INVALID");
  return parsed;
};

const secureBaseUrl = (value: string): boolean => {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" ||
      (url.protocol === "http:" &&
        ["127.0.0.1", "localhost"].includes(url.hostname))
    );
  } catch {
    return false;
  }
};

export const parseVideoEnvironment = (
  environment: Readonly<Record<string, string | undefined>>,
): VideoEnvironment => {
  const baseUrl = environment["AI_BASE_URL"];
  const model = environment["AI_MODEL"];
  const apiKey = environment["AI_API_KEY"];
  const command = environment["SPEECH_COMMAND"];
  const voice = environment["SPEECH_VOICE"];
  if (
    environment["AI_PROVIDER"] !== "openai-compatible" ||
    baseUrl === undefined ||
    !secureBaseUrl(baseUrl) ||
    model === undefined ||
    model.length === 0 ||
    apiKey === undefined ||
    apiKey.length < 8 ||
    environment["SPEECH_PROVIDER"] !== "edge-command" ||
    command === undefined ||
    command.length === 0 ||
    voice === undefined ||
    voice.length === 0
  )
    throw new Error("VIDEO_PROVIDER_CONFIG_INVALID");
  return {
    ai: {
      baseUrl,
      model,
      apiKey,
      timeoutMs: boundedInteger(
        environment["AI_TIMEOUT_MS"],
        60_000,
        1_000,
        300_000,
      ),
      maxTokens: boundedInteger(
        environment["AI_MAX_TOKENS"],
        16_000,
        1_000,
        384_000,
      ),
    },
    speech: { command, voice },
  };
};
