import { act, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { nextPlaybackFrame, usePlayback } from "./use-playback.js";

afterEach(() => vi.unstubAllGlobals());

describe("usePlayback", () => {
  it("drops visual frames while preserving integer project time", () => {
    expect(
      nextPlaybackFrame({ startedAt: 100, now: 267, fps: 30, totalFrames: 90 }),
    ).toBe(5);
    expect(
      nextPlaybackFrame({ startedAt: 0, now: 9_000, fps: 30, totalFrames: 90 }),
    ).toBe(89);
  });

  it("plays, pauses, seeks, and stops at the last frame", () => {
    let callback: FrameRequestCallback | undefined;
    vi.stubGlobal("requestAnimationFrame", (next: FrameRequestCallback) => {
      callback = next;
      return 1;
    });
    vi.stubGlobal("cancelAnimationFrame", vi.fn());
    let now = 100;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    const { result } = renderHook(() =>
      usePlayback({ fps: 30, totalFrames: 10 }),
    );
    act(() => {
      result.current.seek(4);
    });
    expect(result.current.frame).toBe(4);
    act(() => {
      result.current.play();
    });
    expect(result.current.isPlaying).toBe(true);
    now = 500;
    act(() => callback?.(500));
    expect(result.current.frame).toBe(9);
    expect(result.current.isPlaying).toBe(false);
    act(() => {
      result.current.pause();
    });
  });

  it("honors reduced motion without scheduling visual frames", () => {
    const request = vi.fn();
    vi.stubGlobal("requestAnimationFrame", request);
    const { result } = renderHook(() =>
      usePlayback({ fps: 30, totalFrames: 10, reducedMotion: true }),
    );
    act(() => {
      result.current.play();
    });
    expect(result.current.frame).toBe(9);
    expect(result.current.isPlaying).toBe(false);
    expect(request).not.toHaveBeenCalled();
  });
});
