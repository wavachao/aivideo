import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { EditorProvider, useEditorStore } from "../editor/editor-provider.js";
import { createLocalProject } from "../new-project/create-local-project.js";
import { TemplateControls } from "./template-controls.js";

const project = createLocalProject({
  script: "模板切换必须保留结构化场景，并为其他画幅建立布局覆盖。".repeat(3),
  useCase: "产品讲解",
  ratio: "9:16",
  durationSeconds: 30,
  narrationMode: "none",
  style: "minimal",
  brandPreset: "midnight",
});

const Probe = () => {
  const value = useEditorStore((state) => state.project);
  return <output aria-label="template project">{JSON.stringify(value)}</output>;
};

describe("TemplateControls", () => {
  it("replaces a scene and creates responsive overrides", async () => {
    const user = userEvent.setup();
    const scene = project.scenes[0];
    const composition = project.compositions[0];
    expect(scene).toBeDefined();
    expect(composition).toBeDefined();
    if (scene === undefined || composition === undefined) return;

    render(
      <EditorProvider project={project}>
        <TemplateControls
          sceneId={scene.id}
          compositionId={composition.id}
          currentTemplateId={scene.templateId}
        />
        <Probe />
      </EditorProvider>,
    );
    await user.selectOptions(screen.getByLabelText("场景模板"), "comparison");
    await user.click(screen.getByRole("button", { name: "应用模板" }));

    const output = screen.getByLabelText("template project");
    expect(output).toHaveTextContent('"templateId":"comparison"');
    expect(output).toHaveTextContent('"name":"Comparison left"');
    expect(output).toHaveTextContent('"layoutOverrides"');
  });
});
