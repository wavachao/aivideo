import { fireEvent, render, screen } from "@testing-library/react";
import { NodeSchema, ProjectSchema } from "@scenesvg/schema";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { CanvasStage } from "./canvas-stage.js";

const baseProject = createLocalProject({
  script:
    "画布需要精确选择节点，支持多选、键盘微调和一次提交的拖动变换。".repeat(2),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "editorial",
  brandPreset: "midnight",
});
const scene = baseProject.scenes[0];
const title = scene?.nodes.find(({ type }) => type === "text");
const accent = scene?.nodes.find(({ name }) => name === "Accent");
if (scene === undefined || title === undefined || accent === undefined) {
  throw new Error("Canvas fixture invalid");
}

const ProjectProbe = () => {
  const project = useEditorStore((state) => state.project);
  const undo = useEditorStore((state) => state.undo);
  return (
    <>
      <output aria-label="project snapshot">{JSON.stringify(project)}</output>
      <button type="button" onClick={undo}>
        撤销测试
      </button>
    </>
  );
};

const renderStage = (project = baseProject) =>
  render(
    <EditorProvider project={project}>
      <CanvasStage
        compositionId={project.compositions[0]?.id ?? ""}
        frame={0}
      />
      <ProjectProbe />
    </EditorProvider>,
  );

const nodeElement = (container: HTMLElement, nodeId: string) => {
  const element = container.querySelector(`[data-node-id="${nodeId}"]`);
  if (!(element instanceof SVGElement))
    throw new Error("Rendered node missing");
  return element;
};

describe("CanvasStage", () => {
  it("selects, shift-selects, and clears nodes", () => {
    const { container } = renderStage();
    fireEvent.click(nodeElement(container, title.id));
    expect(nodeElement(container, title.id)).toHaveAttribute(
      "data-selected",
      "true",
    );
    fireEvent.click(nodeElement(container, accent.id), { shiftKey: true });
    expect(container.querySelectorAll("[data-selected=true]")).toHaveLength(2);
    fireEvent.click(screen.getByRole("main", { name: "画布" }));
    expect(container.querySelectorAll("[data-selected=true]")).toHaveLength(0);
  });

  it("nudges selected nodes by 1px or 10px", () => {
    const { container } = renderStage();
    const canvas = screen.getByRole("main", { name: "画布" });
    fireEvent.click(nodeElement(container, title.id));
    fireEvent.keyDown(canvas, { key: "ArrowRight" });
    fireEvent.keyDown(canvas, { key: "ArrowDown", shiftKey: true });
    const snapshot = ProjectSchema.parse(
      JSON.parse(
        screen.getByLabelText("project snapshot").textContent,
      ) as unknown,
    );
    const moved = snapshot.scenes[0]?.nodes.find(({ id }) => id === title.id);
    expect(moved?.props.x).toBe(title.props.x + 1);
    expect(moved?.props.y).toBe(title.props.y + 10);
  });

  it("commits a drag once and one undo restores the exact project", () => {
    const { container } = renderStage();
    const before = screen.getByLabelText("project snapshot").textContent;
    const element = nodeElement(container, title.id);
    fireEvent.pointerDown(element, { clientX: 100, clientY: 100 });
    fireEvent.pointerMove(screen.getByRole("main", { name: "画布" }), {
      clientX: 130,
      clientY: 120,
    });
    fireEvent.pointerUp(screen.getByRole("main", { name: "画布" }), {
      clientX: 130,
      clientY: 120,
    });
    expect(screen.getByLabelText("project snapshot").textContent).not.toBe(
      before,
    );
    fireEvent.click(screen.getByRole("button", { name: "撤销测试" }));
    expect(screen.getByLabelText("project snapshot").textContent).toBe(before);
  });

  it("shows safe-area risk and refuses to transform locked nodes", () => {
    const lockedTitle = NodeSchema.parse({ ...title, locked: true });
    const project = ProjectSchema.parse({
      ...baseProject,
      scenes: [
        {
          ...scene,
          nodes: scene.nodes.map((node) =>
            node.id === title.id ? lockedTitle : node,
          ),
        },
      ],
    });
    const { container } = renderStage(project);
    const before = screen.getByLabelText("project snapshot").textContent;
    fireEvent.click(nodeElement(container, title.id));
    expect(screen.getByText(/安全区/u)).toBeVisible();
    fireEvent.keyDown(screen.getByRole("main", { name: "画布" }), {
      key: "ArrowRight",
    });
    expect(screen.getByLabelText("project snapshot").textContent).toBe(before);
  });

  it("warns when a selected node crosses the safe area", () => {
    const background = scene.nodes.find(({ name }) => name === "Background");
    if (background === undefined) throw new Error("Canvas fixture invalid");
    const { container } = renderStage();
    fireEvent.click(nodeElement(container, background.id));
    expect(screen.getByText("内容超出安全区")).toBeVisible();
  });
});
