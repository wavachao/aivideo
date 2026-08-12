import { BatchCommand, SetNodeAnimationsCommand } from "@scenesvg/editor-store";
import type { AnimationTrack, Node } from "@scenesvg/schema";
import { useState } from "react";

import { useEditorStore } from "../editor/editor-provider.js";
import { PatchPreview, type LocalPatchChange } from "./patch-preview.js";

const staggerTrack = (node: Node, index: number): AnimationTrack => ({
  id: `ai-stagger-${node.id}`,
  preset: "stagger",
  property: "position",
  keyframes: [
    { frame: index * 6, value: [node.props.x, node.props.y + 32] },
    {
      frame: index * 6 + 14,
      value: [node.props.x, node.props.y],
      easing: "ease-out",
    },
  ],
});

export const AiEditPanel = () => {
  const project = useEditorStore((state) => state.project);
  const selection = useEditorStore((state) => state.selection);
  const execute = useEditorStore((state) => state.execute);
  const [instruction, setInstruction] = useState("");
  const [changes, setChanges] = useState<readonly LocalPatchChange[]>([]);
  const [accepted, setAccepted] = useState<ReadonlySet<string>>(new Set());
  const nodes = project.scenes.flatMap(({ nodes: sceneNodes }) =>
    sceneNodes.filter((node) => selection.has(node.id) && node.locked !== true),
  );

  const preview = () => {
    const next = nodes.map((node) => ({
      targetId: node.id,
      property: "animations" as const,
      summary: `${node.name ?? node.type}：错开进入动画`,
    }));
    setChanges(next);
    setAccepted(new Set(next.map(({ targetId }) => targetId)));
  };
  const reject = () => {
    setChanges([]);
    setAccepted(new Set());
  };
  const apply = (selected: ReadonlySet<string> = accepted) => {
    const commands = nodes.flatMap((node, index) => {
      if (!selected.has(node.id)) return [];
      const track = staggerTrack(node, index);
      return [
        new SetNodeAnimationsCommand(node.id, [
          ...node.animations.filter(({ id }) => id !== track.id),
          track,
        ]),
      ];
    });
    if (commands.length > 0)
      execute(new BatchCommand("Apply AI patch", commands));
    reject();
  };

  return (
    <section className="ai-edit-panel" aria-label="AI 局部编辑">
      <h2>AI 局部编辑</h2>
      <label>
        <span>只修改当前选择（{selection.size}）</span>
        <textarea
          aria-label="AI 局部指令"
          value={instruction}
          placeholder="例如：让这些元素依次错开进入"
          onChange={(event) => {
            setInstruction(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        disabled={instruction.trim() === "" || nodes.length === 0}
        onClick={preview}
      >
        预览 AI 修改
      </button>
      {changes.length > 0 && (
        <PatchPreview
          changes={changes}
          acceptedIds={accepted}
          onToggle={(targetId) => {
            const next = new Set(accepted);
            if (next.has(targetId)) next.delete(targetId);
            else next.add(targetId);
            setAccepted(next);
          }}
          onAcceptAll={() => {
            apply(new Set(changes.map(({ targetId }) => targetId)));
          }}
          onAccept={() => {
            apply();
          }}
          onReject={reject}
        />
      )}
    </section>
  );
};
