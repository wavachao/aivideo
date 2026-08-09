import { useState } from "react";
import type { EditorCommand } from "@scenesvg/editor-store";
import { ProjectSchema, type Node, type Project } from "@scenesvg/schema";
import { getTemplate, templateIds } from "@scenesvg/templates";

import { useEditorStore } from "../editor/editor-provider.js";

const propsForOverride = (node: Node) => ({
  x: node.props.x,
  y: node.props.y,
  ...(node.type === "text"
    ? { maxWidth: node.props.maxWidth, fontSize: node.props.fontSize }
    : {}),
  ...(node.type === "rect" ||
  node.type === "image" ||
  node.type === "icon" ||
  node.type === "chart"
    ? { width: node.props.width, height: node.props.height }
    : {}),
});

const slotsFromScene = (scene: Project["scenes"][number]) => {
  const title = scene.nodes.find(
    (node) => node.type === "text" && node.name === "Title",
  );
  const text = title?.type === "text" ? title.props.text : "Editable story";
  return {
    title: text,
    subtitle: text,
    quote: text,
    author: "SceneSVG",
    cta: "开始创作",
    item1: "结构化",
    item2: "可编辑",
    item3: "确定性",
    label: text,
    value: 42,
    labels: "一,二,三",
    values: [12, 24, 36],
  };
};

interface OverrideInput {
  readonly project: Project;
  readonly scene: Project["scenes"][number];
  readonly sourceCompositionId: string;
  readonly templateId: string;
  readonly sourceNodes: readonly Node[];
}

const templateOverrides = ({
  project,
  scene,
  sourceCompositionId,
  templateId,
  sourceNodes,
}: OverrideInput) => {
  const template = getTemplate(templateId);
  const slots = slotsFromScene(scene);
  return project.compositions
    .filter(({ id }) => id !== sourceCompositionId)
    .flatMap((composition) => {
      const target = template.create({
        sceneId: `${scene.id}-layout`,
        composition,
        slots,
        brand: project.brand,
      });
      return sourceNodes.flatMap((node) => {
        const targetNode = target.nodes.find(({ name }) => name === node.name);
        return targetNode === undefined
          ? []
          : [
              {
                compositionId: composition.id,
                nodeId: node.id,
                props: propsForOverride(targetNode),
              },
            ];
      });
    });
};

class ApplySceneTemplateCommand implements EditorCommand {
  readonly label = "Apply scene template";

  constructor(
    readonly sceneId: string,
    readonly compositionId: string,
    readonly templateId: string,
  ) {}

  apply(project: Project): Project {
    const scene = project.scenes.find(({ id }) => id === this.sceneId);
    const sourceComposition = project.compositions.find(
      ({ id }) => id === this.compositionId,
    );
    if (scene === undefined || sourceComposition === undefined) return project;
    const template = getTemplate(this.templateId);
    const slots = slotsFromScene(scene);
    const source = template.create({
      sceneId: scene.id,
      composition: sourceComposition,
      slots,
      brand: project.brand,
    });
    const oldIds = new Set(scene.nodes.map(({ id }) => id));
    const retained = (project.layoutOverrides ?? []).filter(
      ({ nodeId }) => !oldIds.has(nodeId),
    );
    const overrides = templateOverrides({
      project,
      scene,
      sourceCompositionId: sourceComposition.id,
      templateId: this.templateId,
      sourceNodes: source.nodes,
    });
    return ProjectSchema.parse({
      ...project,
      scenes: project.scenes.map((item) =>
        item.id === scene.id
          ? { ...source, durationFrames: scene.durationFrames }
          : item,
      ),
      layoutOverrides: [...retained, ...overrides],
    });
  }

  invert(before: Project): EditorCommand {
    return {
      label: "Restore scene template",
      apply: () => before,
      invert: (current) => ({
        label: "Restore scene template",
        apply: () => current,
        invert: () => this,
      }),
    };
  }
}

interface TemplateControlsProps {
  readonly sceneId: string;
  readonly compositionId: string;
  readonly currentTemplateId: string;
}

export const TemplateControls = ({
  sceneId,
  compositionId,
  currentTemplateId,
}: TemplateControlsProps) => {
  const execute = useEditorStore((state) => state.execute);
  const setSelection = useEditorStore((state) => state.setSelection);
  const [templateId, setTemplateId] = useState(currentTemplateId);
  return (
    <div className="template-controls">
      <select
        aria-label="场景模板"
        value={templateId}
        onChange={(event) => {
          setTemplateId(event.target.value);
        }}
      >
        {templateIds.map((id) => (
          <option key={id} value={id}>
            {id}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={() => {
          execute(
            new ApplySceneTemplateCommand(sceneId, compositionId, templateId),
          );
          setSelection(new Set());
        }}
      >
        应用模板
      </button>
    </div>
  );
};
