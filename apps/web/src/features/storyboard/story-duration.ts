export type DurationStatus = "under" | "on-target" | "over";

export interface DurationAssessment {
  readonly status: DurationStatus;
  readonly differenceFrames: number;
}

export const durationAssessment = (
  actualFrames: number,
  targetFrames: number,
): DurationAssessment => {
  const differenceFrames = actualFrames - targetFrames;
  const tolerance = Math.max(1, Math.round(targetFrames * 0.1));
  return {
    status:
      differenceFrames > tolerance
        ? "over"
        : differenceFrames < -tolerance
          ? "under"
          : "on-target",
    differenceFrames,
  };
};
