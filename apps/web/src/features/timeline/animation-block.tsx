import { useState } from "react";
import {
  DuplicateAnimationCommand,
  RemoveAnimationCommand,
  UpdateAnimationTrackCommand,
  type EditorStore,
} from "@scenesvg/editor-store";
import { AnimationTrackSchema, type AnimationTrack } from "@scenesvg/schema";

import { NumberField } from "../../components/number-field.js";

interface AnimationBlockProps {
  readonly nodeId: string;
  readonly index: number;
  readonly track: AnimationTrack;
  readonly execute: EditorStore["execute"];
  readonly duplicateId: string;
}

const movedTrack = (
  track: AnimationTrack,
  edge: "start" | "end",
  frame: number,
): AnimationTrack => {
  const keyframes = track.keyframes.map((keyframe, index) => {
    const isEdge =
      edge === "start" ? index === 0 : index === track.keyframes.length - 1;
    return isEdge ? { ...keyframe, frame } : keyframe;
  });
  return AnimationTrackSchema.parse({ ...track, keyframes });
};

const BlockHeader = ({
  nodeId,
  index,
  track,
  execute,
  duplicateId,
}: AnimationBlockProps) => {
  const [expanded, setExpanded] = useState(false);
  const first = track.keyframes[0]?.frame ?? 0;
  const last = track.keyframes.at(-1)?.frame ?? first;
  return (
    <>
      <header>
        <strong>{track.preset ?? "自定义"}</strong>
        <span>{String(last - first)}f</span>
        <button
          type="button"
          aria-label="展开属性轨道"
          onClick={() => {
            setExpanded((value) => !value);
          }}
        >
          ⌄
        </button>
        <button
          type="button"
          aria-label="复制动画"
          onClick={() => {
            execute(new DuplicateAnimationCommand(nodeId, index, duplicateId));
          }}
        >
          复制
        </button>
        <button
          type="button"
          aria-label="删除动画"
          onClick={() => {
            execute(new RemoveAnimationCommand(nodeId, index));
          }}
        >
          删除
        </button>
      </header>
      {expanded ? <p className="property-row">{track.property}</p> : null}
    </>
  );
};

const RangeFields = ({
  nodeId,
  index,
  track,
  execute,
}: AnimationBlockProps) => {
  const first = track.keyframes[0]?.frame ?? 0;
  const last = track.keyframes.at(-1)?.frame ?? first;
  return (
    <div className="animation-range">
      <NumberField
        label="开始帧"
        value={first}
        min={0}
        onCommit={(frame) => {
          execute(
            new UpdateAnimationTrackCommand(
              nodeId,
              index,
              movedTrack(track, "start", Math.min(frame, last - 1)),
            ),
          );
        }}
      />
      <NumberField
        label="结束帧"
        value={last}
        min={first + 1}
        onCommit={(frame) => {
          execute(
            new UpdateAnimationTrackCommand(
              nodeId,
              index,
              movedTrack(track, "end", frame),
            ),
          );
        }}
      />
    </div>
  );
};

export const AnimationBlock = (props: AnimationBlockProps) => (
  <article className="animation-block">
    <BlockHeader {...props} />
    <RangeFields {...props} />
  </article>
);
