import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createLocalProject } from "../new-project/create-local-project.js";
import { SceneList } from "./scene-list.js";

const project = createLocalProject({
  script:
    "场景列表需要支持明确选择与可访问的顺序调整，并保持结构化项目为唯一真源。".repeat(
      2,
    ),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "editorial",
  brandPreset: "midnight",
});
const scenes = [
  project.scenes[0],
  project.scenes[0] === undefined
    ? undefined
    : {
        ...project.scenes[0],
        id: "scene-summary",
        purpose: "Summary" as const,
      },
].filter((scene) => scene !== undefined);

describe("SceneList", () => {
  it("selects and reorders scenes with named controls", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onReorder = vi.fn();
    render(
      <SceneList
        scenes={scenes}
        selectedSceneId={scenes[0]?.id ?? ""}
        onSelect={onSelect}
        onReorder={onReorder}
      />,
    );
    await user.click(screen.getByRole("button", { name: /Summary/u }));
    expect(onSelect).toHaveBeenCalledWith("scene-summary");
    await user.click(screen.getByRole("button", { name: "上移场景 2" }));
    expect(onReorder).toHaveBeenCalledWith(["scene-summary", scenes[0]?.id]);
    await user.click(screen.getByRole("button", { name: "下移场景 1" }));
    expect(onReorder).toHaveBeenLastCalledWith([
      "scene-summary",
      scenes[0]?.id,
    ]);
  });
});
