import type { AnimatableValue, AnimationTrack } from "@scenesvg/schema";

import { evaluateEasing } from "./easing.js";
import { TimelineEvaluationError } from "./types.js";

const parseColor = (
  value: string,
): readonly [number, number, number, number] | undefined => {
  const match =
    /^#([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})([0-9A-Fa-f]{2})$/.exec(
      value,
    );
  if (match === null) {
    return undefined;
  }
  return [
    Number.parseInt(match[1] ?? "0", 16),
    Number.parseInt(match[2] ?? "0", 16),
    Number.parseInt(match[3] ?? "0", 16),
    Number.parseInt(match[4] ?? "0", 16),
  ];
};

const colorChannel = (value: number) =>
  Math.round(value).toString(16).padStart(2, "0").toUpperCase();
const interpolateColor = (
  from: string,
  to: string,
  progress: number,
): string => {
  const fromChannels = parseColor(from);
  const toChannels = parseColor(to);
  if (fromChannels === undefined || toChannels === undefined) {
    if (from === to) {
      return from;
    }
    throw new TimelineEvaluationError("INTERPOLATION_VALUE_MISMATCH");
  }
  return `#${[
    colorChannel(
      fromChannels[0] + (toChannels[0] - fromChannels[0]) * progress,
    ),
    colorChannel(
      fromChannels[1] + (toChannels[1] - fromChannels[1]) * progress,
    ),
    colorChannel(
      fromChannels[2] + (toChannels[2] - fromChannels[2]) * progress,
    ),
    colorChannel(
      fromChannels[3] + (toChannels[3] - fromChannels[3]) * progress,
    ),
  ].join("")}`;
};

const interpolateValue = (
  from: AnimatableValue,
  to: AnimatableValue,
  progress: number,
): AnimatableValue => {
  if (typeof from === "number" && typeof to === "number") {
    return from + (to - from) * progress;
  }
  if (Array.isArray(from) && Array.isArray(to)) {
    return [
      from[0] + (to[0] - from[0]) * progress,
      from[1] + (to[1] - from[1]) * progress,
    ];
  }
  if (typeof from === "string" && typeof to === "string") {
    return interpolateColor(from, to, progress);
  }
  throw new TimelineEvaluationError("INTERPOLATION_VALUE_MISMATCH");
};

const findSegment = (keyframes: AnimationTrack["keyframes"], frame: number) => {
  for (let index = 0; index < keyframes.length - 1; index += 1) {
    const current = keyframes[index];
    const next = keyframes[index + 1];
    if (current !== undefined && next !== undefined && frame <= next.frame) {
      return { current, next };
    }
  }
  return undefined;
};

export const interpolateTrack = (
  track: AnimationTrack,
  frame: number,
): AnimatableValue => {
  const first = track.keyframes.at(0);
  const last = track.keyframes.at(-1);
  if (first === undefined || last === undefined) {
    throw new TimelineEvaluationError("INTERPOLATION_VALUE_MISMATCH");
  }
  if (frame < first.frame) {
    return first.value;
  }
  if (frame >= last.frame) {
    return last.value;
  }

  const segment = findSegment(track.keyframes, frame);
  if (segment === undefined || segment.current.hold === true) {
    return segment?.current.value ?? last.value;
  }
  const duration = segment.next.frame - segment.current.frame;
  const progress = (frame - segment.current.frame) / duration;
  const eased = evaluateEasing(segment.current.easing ?? "linear", progress);
  return interpolateValue(segment.current.value, segment.next.value, eased);
};
