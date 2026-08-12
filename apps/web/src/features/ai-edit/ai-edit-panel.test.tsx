import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { AiEditPanel } from "./ai-edit-panel.js";

const TestEditor = () => {
  const project = useEditorStore((state) => state.project);
  const setSelection = useEditorStore((state) => state.setSelection);
  const undo = useEditorStore((state) => state.undo);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setSelection(new Set(["rect-1", "text-1"]));
        }}
      >
        选择两个图层
      </button>
      <button type="button" onClick={undo}>
        撤销
      </button>
      <AiEditPanel />
      <output aria-label="project snapshot">{JSON.stringify(project)}</output>
    </>
  );
};

describe("AiEditPanel", () => {
  it("previews independent changes and applies them as one reversible batch", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={createMinimalProject()}>
        <TestEditor />
      </EditorProvider>,
    );
    const before = screen.getByLabelText("project snapshot").textContent;
    await user.click(screen.getByRole("button", { name: "选择两个图层" }));
    await user.type(screen.getByLabelText("AI 局部指令"), "依次错开进入动画");
    await user.click(screen.getByRole("button", { name: "预览 AI 修改" }));

    expect(screen.getAllByRole("checkbox", { checked: true })).toHaveLength(2);
    await user.click(screen.getByLabelText("接受 text-1 的 animations 修改"));
    await user.click(screen.getByRole("button", { name: "接受所选修改" }));
    const applied = screen.getByLabelText("project snapshot").textContent;
    expect(applied).not.toBe(before);
    expect(applied).toContain("ai-stagger-rect-1");
    expect(applied).not.toContain("ai-stagger-text-1");

    await user.click(screen.getByRole("button", { name: "撤销" }));
    expect(screen.getByLabelText("project snapshot")).toHaveTextContent(before);
  });

  it("rejects the whole preview without changing the project", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={createMinimalProject()}>
        <TestEditor />
      </EditorProvider>,
    );
    const before = screen.getByLabelText("project snapshot").textContent;
    await user.click(screen.getByRole("button", { name: "选择两个图层" }));
    await user.type(screen.getByLabelText("AI 局部指令"), "错开动画");
    await user.click(screen.getByRole("button", { name: "预览 AI 修改" }));
    await user.click(screen.getByRole("button", { name: "拒绝全部修改" }));

    expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
    expect(screen.getByLabelText("project snapshot")).toHaveTextContent(before);
  });

  it("accepts every previewed operation as one reversible command", async () => {
    const user = userEvent.setup();
    render(
      <EditorProvider project={createMinimalProject()}>
        <TestEditor />
      </EditorProvider>,
    );
    await user.click(screen.getByRole("button", { name: "选择两个图层" }));
    await user.type(screen.getByLabelText("AI 局部指令"), "错开动画");
    await user.click(screen.getByRole("button", { name: "预览 AI 修改" }));
    await user.click(screen.getByRole("button", { name: "接受全部修改" }));

    const applied = screen.getByLabelText("project snapshot");
    expect(applied).toHaveTextContent("ai-stagger-rect-1");
    expect(applied).toHaveTextContent("ai-stagger-text-1");
    await user.click(screen.getByRole("button", { name: "撤销" }));
    expect(applied).not.toHaveTextContent("ai-stagger-");
  });
});
