import { useState } from "react";

import { useEditorStore } from "../editor/editor-provider.js";
import { SetProjectMetadataCommand } from "./project-metadata-command.js";

interface CaptionTrackProps {
  readonly sceneId: string;
}

export const CaptionTrack = ({ sceneId }: CaptionTrackProps) => {
  const project = useEditorStore((state) => state.project);
  const execute = useEditorStore((state) => state.execute);
  const [text, setText] = useState("");
  const [endFrame, setEndFrame] = useState("30");
  const [error, setError] = useState("");
  const addCaption = () => {
    const end = Number(endFrame);
    if (text.trim() === "" || !Number.isInteger(end) || end <= 0) {
      setError("字幕文本不能为空，结束帧必须晚于开始帧。");
      return;
    }
    const existing = project.captions ?? [];
    execute(
      new SetProjectMetadataCommand({
        ...(project.audioTracks === undefined
          ? {}
          : { audioTracks: project.audioTracks }),
        captions: [
          ...existing,
          {
            id: `caption-${String(existing.length + 1)}`,
            sceneId,
            startFrame: 0,
            endFrame: end,
            text: text.trim(),
          },
        ],
      }),
    );
    setText("");
    setError("");
  };
  return (
    <section className="caption-track">
      <input
        aria-label="字幕文本"
        value={text}
        placeholder="字幕"
        onChange={(event) => {
          setText(event.target.value);
        }}
      />
      <input
        aria-label="字幕结束帧"
        inputMode="numeric"
        value={endFrame}
        onChange={(event) => {
          setEndFrame(event.target.value);
        }}
      />
      <button type="button" onClick={addCaption}>
        添加字幕
      </button>
      {error === "" ? null : <small role="alert">{error}</small>}
    </section>
  );
};
