import { access, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { describe, expect, it, vi } from "vitest";

import {
  CommandSpeechProvider,
  SpeechProviderError,
  type CommandRunner,
} from "./speech-provider.js";

const missing = async (path: string) => {
  try {
    await access(path);
    return false;
  } catch {
    return true;
  }
};

describe("CommandSpeechProvider", () => {
  it("passes narration through a private file and returns a probed artifact", async () => {
    const directory = await mkdtemp(join(tmpdir(), "scenesvg-speech-test-"));
    const runner = vi.fn<CommandRunner>(async (_command, args) => {
      const inputIndex = args.indexOf("--file");
      const mediaIndex = args.indexOf("--write-media");
      const subtitleIndex = args.indexOf("--write-subtitles");
      const inputPath = args[inputIndex + 1];
      const audioPath = args[mediaIndex + 1];
      const subtitlePath = args[subtitleIndex + 1];
      if (
        inputPath === undefined ||
        audioPath === undefined ||
        subtitlePath === undefined
      )
        throw new Error("TEST_COMMAND_ARGS_INVALID");
      expect(await readFile(inputPath, "utf8")).toBe(
        "真实旁白不会进入进程参数",
      );
      await writeFile(audioPath, "audio");
      await writeFile(
        subtitlePath,
        "1\n00:00:00,000 --> 00:00:01,250\n真实旁白\n",
      );
    });
    const provider = new CommandSpeechProvider(
      { command: "edge-tts", voice: "zh-CN-XiaoxiaoNeural" },
      runner,
      () => Promise.resolve(1.25),
    );

    const artifact = await provider.synthesize({
      segmentId: "scene-1",
      text: "真实旁白不会进入进程参数",
      language: "zh-CN",
      outputDirectory: directory,
      rate: "+0%",
    });

    expect(artifact).toMatchObject({
      segmentId: "scene-1",
      durationSeconds: 1.25,
    });
    const args = runner.mock.calls[0]?.[1] ?? [];
    expect(args).not.toContain("真实旁白不会进入进程参数");
    expect(args).toContain("--file");
    expect(args).toContain("--voice");
    expect(await missing(join(directory, "scene-1-narration.txt"))).toBe(true);
  });

  it("fails closed with a stable code and removes narration on command failure", async () => {
    const directory = await mkdtemp(join(tmpdir(), "scenesvg-speech-test-"));
    const provider = new CommandSpeechProvider(
      { command: "edge-tts", voice: "zh-CN-XiaoxiaoNeural" },
      () => Promise.reject(new Error("command included sensitive details")),
      () => Promise.resolve(1),
    );

    const error = await provider
      .synthesize({
        segmentId: "scene-2",
        text: "敏感旁白",
        language: "zh-CN",
        outputDirectory: directory,
        rate: "+0%",
      })
      .catch((value: unknown) => value);
    expect(error).toBeInstanceOf(SpeechProviderError);
    expect(error).toMatchObject({ code: "SPEECH_SYNTHESIS_FAILED" });
    expect(String(error)).not.toContain("sensitive details");
    expect(await missing(join(directory, "scene-2-narration.txt"))).toBe(true);
  });

  it("rejects unsafe segment identifiers before touching the filesystem", async () => {
    const provider = new CommandSpeechProvider({
      command: "edge-tts",
      voice: "zh-CN-XiaoxiaoNeural",
    });
    await expect(
      provider.synthesize({
        segmentId: "../escape",
        text: "unsafe",
        language: "en-US",
        outputDirectory: tmpdir(),
        rate: "+0%",
      }),
    ).rejects.toMatchObject({ code: "SPEECH_INPUT_INVALID" });
  });
});
