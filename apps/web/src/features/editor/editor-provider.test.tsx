import { fireEvent, render, screen } from "@testing-library/react";
import { UpdateNodeCommand } from "@scenesvg/editor-store";
import { NodeSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { createLocalProject } from "../new-project/create-local-project.js";
import { EditorProvider, useEditorStore } from "./editor-provider.js";

const project = createLocalProject({
  script:
    "验证编辑器快捷键不会侵入文本输入自身的撤销历史，并保持项目命令可逆。".repeat(
      2,
    ),
  useCase: "知识科普",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "minimal",
  brandPreset: "midnight",
});
const nodeId = project.scenes[0]?.nodes[0]?.id ?? "missing";

const Controls = () => {
  const x = useEditorStore(
    (state) => state.project.scenes[0]?.nodes[0]?.props.x,
  );
  const execute = useEditorStore((state) => state.execute);
  return (
    <>
      <output aria-label="node x">{x}</output>
      <button
        type="button"
        onClick={() => {
          execute(
            new UpdateNodeCommand(nodeId, (node) =>
              NodeSchema.parse({ ...node, props: { ...node.props, x: 200 } }),
            ),
          );
        }}
      >
        移动节点
      </button>
      <textarea aria-label="文本编辑" />
    </>
  );
};

describe("EditorProvider", () => {
  it("binds undo and redo keyboard shortcuts", () => {
    render(
      <EditorProvider project={project}>
        <Controls />
      </EditorProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "移动节点" }));
    expect(screen.getByLabelText("node x")).toHaveTextContent("200");
    fireEvent.keyDown(window, { key: "z", ctrlKey: true });
    expect(screen.getByLabelText("node x")).toHaveTextContent("0");
    fireEvent.keyDown(window, { key: "Z", metaKey: true, shiftKey: true });
    expect(screen.getByLabelText("node x")).toHaveTextContent("200");
  });

  it("leaves native text editing shortcuts alone", () => {
    render(
      <EditorProvider project={project}>
        <Controls />
      </EditorProvider>,
    );
    fireEvent.click(screen.getByRole("button", { name: "移动节点" }));
    fireEvent.keyDown(screen.getByLabelText("文本编辑"), {
      key: "z",
      ctrlKey: true,
    });
    expect(screen.getByLabelText("node x")).toHaveTextContent("200");
  });

  it("requires the provider", () => {
    expect(() => render(<Controls />)).toThrow("[EDITOR_PROVIDER_MISSING]");
  });
});
