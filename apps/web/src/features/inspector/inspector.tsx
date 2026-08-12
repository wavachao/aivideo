import { useState } from "react";

import { useEditorStore } from "../editor/editor-provider.js";
import { AiEditPanel } from "../ai-edit/ai-edit-panel.js";
import { ContentPanel } from "./content-panel.js";
import { LayerActions } from "./layer-actions.js";
import { StylePanel } from "./style-panel.js";
import { TransformPanel } from "./transform-panel.js";

export const Inspector = () => {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const executeCommand = useEditorStore((state) => state.execute);
  const setSelection = useEditorStore((state) => state.setSelection);
  const [error, setError] = useState("");
  const scene =
    project.scenes.find(({ nodes }) =>
      nodes.some(({ id }) => selection.has(id)),
    ) ?? project.scenes[0];
  if (scene === undefined) return null;
  const nodes = scene.nodes.filter(({ id }) => selection.has(id));
  const execute: typeof executeCommand = (command) => {
    try {
      executeCommand(command);
      setError("");
    } catch {
      setError("操作无法完成，项目未被修改。请检查选中图层后重试。");
    }
  };

  return (
    <aside className="inspector" aria-label="属性检查器">
      <div className="panel-heading">
        <span>属性</span>
        <span>
          {nodes.length === 0 ? scene.purpose : `${String(nodes.length)} 已选`}
        </span>
      </div>
      {error === "" ? null : (
        <p role="alert" className="inspector-error">
          {error}
        </p>
      )}
      {nodes.length === 0 ? (
        <p className="panel-empty">选择画布或图层列表中的元素以编辑源属性。</p>
      ) : (
        <>
          <ContentPanel nodes={nodes} execute={execute} />
          <TransformPanel nodes={nodes} execute={execute} />
          <StylePanel nodes={nodes} execute={execute} />
        </>
      )}
      <LayerActions
        project={project}
        scene={scene}
        selection={selection}
        execute={execute}
        setSelection={setSelection}
      />
      <AiEditPanel />
    </aside>
  );
};
