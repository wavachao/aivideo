import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { Inspector } from "./inspector.js";

const project = createLocalProject({
  script: "图层操作需要确定性复制，并且每一步都可以精确撤销与重做。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "bold",
  brandPreset: "cobalt",
});

const Status = () => {
  const projectValue = useEditorStore((state) => state.project);
  return (
    <output aria-label="layer project">{JSON.stringify(projectValue)}</output>
  );
};

describe("LayerActions", () => {
  it("moves, locks, hides, duplicates, and deletes a node", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={project}>
        <Inspector />
        <Status />
      </EditorProvider>,
    );
    await user.click(screen.getByRole("button", { name: /选择图层 Title/u }));
    await user.click(screen.getByRole("button", { name: "上移图层" }));
    await user.click(screen.getByRole("button", { name: "下移图层" }));
    await user.click(screen.getByRole("button", { name: "锁定图层" }));
    await user.click(screen.getByRole("button", { name: "解锁图层" }));
    await user.click(screen.getByRole("button", { name: "隐藏图层" }));
    await user.click(screen.getByRole("button", { name: "显示图层" }));
    await user.click(screen.getByRole("button", { name: "复制图层" }));
    expect(screen.getByLabelText("layer project")).toHaveTextContent("copy-1");
    await user.click(screen.getByRole("button", { name: "删除图层" }));
    expect(screen.getByLabelText("layer project")).not.toHaveTextContent(
      "copy-1",
    );
  });
});
