import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { Timeline } from "./timeline.js";

const project = createLocalProject({
  script: "语义时间轴让动画保持易读、可编辑并可精确撤销。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "minimal",
  brandPreset: "midnight",
});

const Probe = () => {
  const value = useEditorStore((state) => state.project);
  return <output aria-label="timeline project">{JSON.stringify(value)}</output>;
};

const compositionId = project.compositions[0]?.id;
if (compositionId === undefined) throw new Error("Fixture invalid");

describe("Timeline", () => {
  it("applies, duplicates, resizes, expands, and removes a semantic animation", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={project}>
        <Timeline
          compositionId={compositionId}
          frame={0}
          onSeek={() => undefined}
        />
        <Probe />
      </EditorProvider>,
    );
    await user.click(
      screen.getByRole("button", { name: /选择时间轴图层 Title/u }),
    );
    await user.selectOptions(screen.getByLabelText("动画预设"), "fade");
    await user.click(screen.getByRole("button", { name: "应用动画" }));
    const expanders = screen.getAllByRole("button", { name: "展开属性轨道" });
    await user.click(expanders[expanders.length - 1] as HTMLButtonElement);
    expect(screen.getAllByText("opacity")).not.toHaveLength(0);
    const duplicates = screen.getAllByRole("button", { name: "复制动画" });
    await user.click(duplicates[duplicates.length - 1] as HTMLButtonElement);
    const endFields = screen.getAllByLabelText("结束帧");
    const lastEnd = endFields[endFields.length - 1] as HTMLInputElement;
    await user.clear(lastEnd);
    await user.type(lastEnd, "24{Enter}");
    const removeButtons = screen.getAllByRole("button", { name: "删除动画" });
    await user.click(removeButtons[0] as HTMLButtonElement);
    expect(screen.getByLabelText("timeline project")).toHaveTextContent(
      '"frame":24',
    );
  });
});
