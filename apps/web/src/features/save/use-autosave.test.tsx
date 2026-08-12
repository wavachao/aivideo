import { act, renderHook } from "@testing-library/react";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AutosaveConflictError, useAutosave } from "./use-autosave.js";

afterEach(() => {
  vi.useRealTimers();
});

describe("useAutosave", () => {
  it("completes the default autosave before the two-second product budget", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue({ revision: 1 });
    const project = createMinimalProject();
    const { rerender } = renderHook(
      ({ commandRevision }) => useAutosave({ project, commandRevision, save }),
      { initialProps: { commandRevision: 0 } },
    );

    rerender({ commandRevision: 1 });
    await act(() => vi.advanceTimersByTimeAsync(1_599));
    expect(save).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(save).toHaveBeenCalledOnce();
  });

  it("saves two seconds after the latest project command", async () => {
    vi.useFakeTimers();
    const save = vi.fn().mockResolvedValue({ revision: 1 });
    const project = createMinimalProject();
    const { rerender } = renderHook(
      ({ commandRevision }) =>
        useAutosave({ project, commandRevision, save, delayMs: 2_000 }),
      { initialProps: { commandRevision: 0 } },
    );

    rerender({ commandRevision: 1 });
    await act(() => vi.advanceTimersByTimeAsync(1_500));
    rerender({ commandRevision: 2 });
    await act(() => vi.advanceTimersByTimeAsync(1_999));
    expect(save).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(save).toHaveBeenCalledOnce();
    expect(save).toHaveBeenCalledWith(project, 0);
  });

  it("shows an explicit conflict and never overwrites silently", async () => {
    vi.useFakeTimers();
    const remote = { ...createMinimalProject(), revision: 2 };
    const save = vi.fn().mockRejectedValue(new AutosaveConflictError(remote));
    const reloadRemote = vi.fn();
    const saveCopy = vi.fn();
    const { result, rerender } = renderHook(
      ({ commandRevision }) =>
        useAutosave({
          project: createMinimalProject(),
          commandRevision,
          save,
          reloadRemote,
          saveCopy,
          delayMs: 2_000,
        }),
      { initialProps: { commandRevision: 0 } },
    );
    rerender({ commandRevision: 1 });
    await act(() => vi.advanceTimersByTimeAsync(2_000));

    expect(result.current.status).toBe("conflict");
    expect(result.current.remote).toEqual(remote);
    act(() => {
      result.current.reloadRemote();
    });
    expect(reloadRemote).toHaveBeenCalledWith(remote);
    act(() => {
      result.current.saveCopy();
    });
    expect(saveCopy).toHaveBeenCalledOnce();
  });
});
