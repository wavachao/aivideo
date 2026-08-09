import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { AudioTrack } from "./audio-track.js";
import { CaptionTrack } from "./caption-track.js";

const project = createLocalProject({
  script: "音频只保存元数据，字幕统一使用整数帧。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "minimal",
  brandPreset: "paper",
});
const Probe = () => {
  const value = useEditorStore((state) => state.project);
  return <output aria-label="media project">{JSON.stringify(value)}</output>;
};

describe("audio and captions", () => {
  it("adds local metadata, scene binding, and a valid caption", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={project}>
        <AudioTrack sceneId={project.scenes[0]?.id ?? ""} />
        <CaptionTrack sceneId={project.scenes[0]?.id ?? ""} />
        <Probe />
      </EditorProvider>,
    );
    await user.upload(
      screen.getByLabelText("选择音频"),
      new File(["audio"], "voice.mp3", { type: "audio/mpeg" }),
    );
    await user.type(screen.getByLabelText("字幕文本"), "精确字幕");
    await user.clear(screen.getByLabelText("字幕结束帧"));
    await user.type(screen.getByLabelText("字幕结束帧"), "30");
    await user.click(screen.getByRole("button", { name: "添加字幕" }));
    expect(screen.getByLabelText("media project")).toHaveTextContent(
      "voice.mp3",
    );
    expect(screen.getByLabelText("media project")).toHaveTextContent(
      "精确字幕",
    );
  });

  it("rejects an invalid caption range", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={project}>
        <CaptionTrack sceneId={project.scenes[0]?.id ?? ""} />
      </EditorProvider>,
    );
    await user.type(screen.getByLabelText("字幕文本"), "错误范围");
    await user.clear(screen.getByLabelText("字幕结束帧"));
    await user.type(screen.getByLabelText("字幕结束帧"), "0");
    await user.click(screen.getByRole("button", { name: "添加字幕" }));
    expect(screen.getByRole("alert")).toHaveTextContent("结束帧");
  });
});
