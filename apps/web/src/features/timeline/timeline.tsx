import { useState } from "react";
import {
  BatchCommand,
  SetNodeAnimationsCommand,
  type EditorStore,
} from "@scenesvg/editor-store";
import type { Node } from "@scenesvg/schema";

import { AudioTrack } from "../audio/audio-track.js";
import { CaptionTrack } from "../audio/caption-track.js";
import { TemplateControls } from "../composition/template-controls.js";
import { useEditorStore } from "../editor/editor-provider.js";
import { AnimationBlock } from "./animation-block.js";
import {
  animationPresetIds,
  createPresetTracks,
  type AnimationPresetId,
} from "./animation-presets.js";
import { Playhead } from "./playhead.js";

interface TimelineProps {
  readonly compositionId: string;
  readonly frame: number;
  readonly onSeek: (frame: number) => void;
  readonly isPlaying?: boolean;
  readonly onTogglePlay?: () => void;
}

const appendPresetCommands = (
  nodes: readonly Node[],
  preset: AnimationPresetId,
  frame: number,
) => {
  const generated = createPresetTracks(
    preset,
    nodes.map(({ id, props }) => ({ id, x: props.x, y: props.y })),
    frame,
  );
  return generated.map(({ nodeId, tracks }) => {
    const node = nodes.find(({ id }) => id === nodeId);
    return new SetNodeAnimationsCommand(nodeId, [
      ...(node?.animations ?? []),
      ...tracks,
    ]);
  });
};

interface PresetControlsProps {
  readonly selected: readonly Node[];
  readonly frame: number;
  readonly execute: EditorStore["execute"];
}

const PresetControls = ({ selected, frame, execute }: PresetControlsProps) => {
  const [preset, setPreset] = useState<AnimationPresetId>("fade");
  return (
    <div className="preset-controls">
      <select
        aria-label="动画预设"
        value={preset}
        onChange={(event) => {
          setPreset(event.target.value as AnimationPresetId);
        }}
      >
        {animationPresetIds.map((id) => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
      </select>
      <button
        type="button"
        disabled={selected.length === 0}
        onClick={() => {
          execute(
            new BatchCommand(
              "Apply animation preset",
              appendPresetCommands(selected, preset, frame),
            ),
          );
        }}
      >
        应用动画
      </button>
    </div>
  );
};

interface TimelineSidebarProps extends PresetControlsProps {
  readonly nodes: readonly Node[];
  readonly selection: ReadonlySet<string>;
  readonly setSelection: EditorStore["setSelection"];
  readonly isPlaying: boolean;
  readonly onTogglePlay: () => void;
}

const TimelineSidebar = (props: TimelineSidebarProps) => (
  <div className="timeline-sidebar">
    <button
      type="button"
      aria-label={props.isPlaying ? "暂停" : "播放"}
      onClick={props.onTogglePlay}
    >
      {props.isPlaying ? "Ⅱ" : "▶"}
    </button>
    <PresetControls
      selected={props.selected}
      frame={props.frame}
      execute={props.execute}
    />
    {props.nodes.map((node) => (
      <button
        key={node.id}
        type="button"
        aria-label={`选择时间轴图层 ${node.name ?? node.type}`}
        aria-pressed={props.selection.has(node.id)}
        onClick={() => {
          props.setSelection(new Set([node.id]));
        }}
      >
        {node.name ?? node.type}
      </button>
    ))}
  </div>
);

const compositionFrames = (
  sceneIds: readonly string[],
  scenes: readonly { readonly id: string; readonly durationFrames: number }[],
) =>
  sceneIds.reduce(
    (sum, id) =>
      sum + (scenes.find((item) => item.id === id)?.durationFrames ?? 0),
    0,
  );

export const Timeline = ({
  compositionId,
  frame,
  onSeek,
  isPlaying = false,
  onTogglePlay = () => undefined,
}: TimelineProps) => {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const setSelection = useEditorStore((state) => state.setSelection);
  const execute = useEditorStore((state) => state.execute);
  const composition = project.compositions.find(
    ({ id }) => id === compositionId,
  );
  const scene = project.scenes.find(
    ({ id }) => composition?.sceneIds[0] === id,
  );
  if (composition === undefined || scene === undefined) return null;
  const selected = scene.nodes.filter(({ id }) => selection.has(id));
  const active = selected.length === 1 ? selected[0] : undefined;
  const totalFrames = compositionFrames(composition.sceneIds, project.scenes);
  return (
    <section className="timeline" aria-label="时间轴">
      <TimelineSidebar
        nodes={scene.nodes}
        selected={selected}
        selection={selection}
        setSelection={setSelection}
        frame={frame}
        execute={execute}
        isPlaying={isPlaying}
        onTogglePlay={onTogglePlay}
      />
      <div className="timeline-main">
        <Playhead frame={frame} totalFrames={totalFrames} onSeek={onSeek} />
        <div className="animation-lane">
          {active?.animations.map((track, index) => (
            <AnimationBlock
              key={`${track.id ?? track.property}-${String(index)}`}
              nodeId={active.id}
              index={index}
              track={track}
              execute={execute}
              duplicateId={`${active.id}-animation-${String(active.animations.length + 1)}`}
            />
          ))}
        </div>
        <div className="media-lane">
          <TemplateControls
            sceneId={scene.id}
            compositionId={composition.id}
            currentTemplateId={scene.templateId}
          />
          <AudioTrack sceneId={scene.id} />
          <CaptionTrack sceneId={scene.id} />
        </div>
      </div>
    </section>
  );
};
