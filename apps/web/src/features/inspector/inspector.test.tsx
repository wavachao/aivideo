import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { Inspector } from "./inspector.js";

const project = createLocalProject({
  script: "检查器必须编辑源节点，而不是动画求值后的临时视觉结果。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "editorial",
  brandPreset: "midnight",
});
const textNodes =
  project.scenes[0]?.nodes.filter(({ type }) => type === "text") ?? [];

const Probe = () => {
  const state = useEditorStore((value) => value);
  return (
    <output aria-label="inspector project">
      {JSON.stringify(state.project)}
    </output>
  );
};

const renderInspector = () =>
  render(
    <EditorProvider project={project}>
      <Inspector />
      <Probe />
    </EditorProvider>,
  );

describe("Inspector", () => {
  it("edits source text and numeric transforms", async () => {
    const user = userEvent.setup();
    renderInspector();
    await user.click(screen.getByRole("button", { name: /选择图层 Title/u }));
    const text = screen.getByLabelText("文本内容");
    await user.clear(text);
    await user.type(text, "新的标题{Enter}");
    const x = screen.getByLabelText("X");
    await user.clear(x);
    await user.type(x, "128{Enter}");
    const width = screen.getByLabelText("宽度");
    await user.clear(width);
    await user.type(width, "800{Enter}");
    expect(screen.getByLabelText("inspector project")).toHaveTextContent(
      "新的标题",
    );
    expect(screen.getByLabelText("inspector project")).toHaveTextContent(
      '"x":128',
    );
    expect(screen.getByLabelText("inspector project")).toHaveTextContent(
      '"maxWidth":800',
    );
  });

  it("shows Mixed and applies one value to compatible selections", () => {
    renderInspector();
    fireEvent.click(screen.getByRole("button", { name: /选择图层 Title/u }));
    fireEvent.click(screen.getByRole("button", { name: /选择图层 Eyebrow/u }), {
      shiftKey: true,
    });
    expect(screen.getByLabelText("Y")).toHaveValue("Mixed");
    fireEvent.change(screen.getByLabelText("Y"), { target: { value: "200" } });
    fireEvent.keyDown(screen.getByLabelText("Y"), { key: "Enter" });
    const output = screen.getByLabelText("inspector project").textContent;
    for (const node of textNodes.slice(0, 2)) {
      expect(output).toContain(`"id":"${node.id}"`);
    }
    expect(output.match(/"y":200/g)).toHaveLength(2);
  });
});
