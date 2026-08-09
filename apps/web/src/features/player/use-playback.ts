import { useCallback, useEffect, useRef, useState } from "react";

interface PlaybackInput {
  readonly fps: number;
  readonly totalFrames: number;
  readonly reducedMotion?: boolean;
}

interface NextFrameInput extends PlaybackInput {
  readonly startedAt: number;
  readonly now: number;
}

const clampFrame = (frame: number, totalFrames: number) =>
  Math.min(Math.max(0, Math.trunc(frame)), Math.max(0, totalFrames - 1));

export const nextPlaybackFrame = ({
  startedAt,
  now,
  fps,
  totalFrames,
}: NextFrameInput): number =>
  clampFrame(Math.floor(((now - startedAt) * fps) / 1_000), totalFrames);

export const usePlayback = ({
  fps,
  totalFrames,
  reducedMotion = false,
}: PlaybackInput) => {
  const [frame, setFrame] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const startedAt = useRef(0);
  const animationFrame = useRef<number | undefined>(undefined);
  const seek = useCallback(
    (next: number) => {
      setFrame(clampFrame(next, totalFrames));
    },
    [totalFrames],
  );
  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);
  const play = useCallback(() => {
    if (reducedMotion) {
      setFrame(Math.max(0, totalFrames - 1));
      return;
    }
    startedAt.current = performance.now() - (frame * 1_000) / fps;
    setIsPlaying(true);
  }, [fps, frame, reducedMotion, totalFrames]);

  useEffect(() => {
    if (!isPlaying) return;
    const tick = () => {
      const next = nextPlaybackFrame({
        startedAt: startedAt.current,
        now: performance.now(),
        fps,
        totalFrames,
      });
      setFrame(next);
      if (next >= totalFrames - 1) {
        setIsPlaying(false);
        return;
      }
      animationFrame.current = requestAnimationFrame(tick);
    };
    animationFrame.current = requestAnimationFrame(tick);
    return () => {
      if (animationFrame.current !== undefined)
        cancelAnimationFrame(animationFrame.current);
    };
  }, [fps, isPlaying, totalFrames]);
  return { frame, isPlaying, play, pause, seek };
};
