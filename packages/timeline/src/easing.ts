import type { Easing } from "@scenesvg/schema";

const clampProgress = (progress: number) => Math.min(1, Math.max(0, progress));
const cubicCoordinate = (time: number, first: number, second: number) => {
  const inverse = 1 - time;
  return (
    3 * inverse * inverse * time * first +
    3 * inverse * time * time * second +
    time ** 3
  );
};
const cubicDerivative = (time: number, first: number, second: number) =>
  3 * (1 - time) ** 2 * first +
  6 * (1 - time) * time * (second - first) +
  3 * time ** 2 * (1 - second);

const solveBezierTime = (progress: number, x1: number, x2: number) => {
  let time = progress;
  for (let iteration = 0; iteration < 8; iteration += 1) {
    const difference = cubicCoordinate(time, x1, x2) - progress;
    const derivative = cubicDerivative(time, x1, x2);
    if (Math.abs(difference) < 1e-9 || Math.abs(derivative) < 1e-9) {
      break;
    }
    time = clampProgress(time - difference / derivative);
  }
  return time;
};

const evaluateSpring = (progress: number) => {
  if (progress === 0 || progress === 1) {
    return progress;
  }
  const raw = 1 - Math.exp(-6 * progress) * Math.cos(8 * progress);
  const endpoint = 1 - Math.exp(-6) * Math.cos(8);
  return raw / endpoint;
};

export const evaluateEasing = (easing: Easing, rawProgress: number): number => {
  const progress = clampProgress(rawProgress);
  if (typeof easing === "object") {
    const time = solveBezierTime(progress, easing.x1, easing.x2);
    return cubicCoordinate(time, easing.y1, easing.y2);
  }

  switch (easing) {
    case "linear":
      return progress;
    case "ease-in":
      return progress ** 2;
    case "ease-out":
      return 1 - (1 - progress) ** 2;
    case "ease-in-out":
      return progress < 0.5
        ? 2 * progress ** 2
        : 1 - (-2 * progress + 2) ** 2 / 2;
    case "spring-soft":
      return evaluateSpring(progress);
  }
};
