import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createLocalProject } from "../new-project/create-local-project.js";
import { CompositionSwitcher } from "./composition-switcher.js";

const project = createLocalProject({
  script: "所有画幅共享内容，但布局覆盖彼此独立。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "editorial",
  brandPreset: "midnight",
});

describe("CompositionSwitcher", () => {
  it("switches three ratios without mutating the project", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <CompositionSwitcher
        compositions={project.compositions}
        activeId={project.compositions[0]?.id ?? ""}
        onSelect={onSelect}
      />,
    );
    await user.click(screen.getByRole("button", { name: "切换到 16:9" }));
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(project.compositions).toHaveLength(3);
  });
});
