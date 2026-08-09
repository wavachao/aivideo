import { useEffect, useRef, useState } from "react";
import type { EditorStore } from "@scenesvg/editor-store";
import type { Node } from "@scenesvg/schema";

import { mixedValue, updateSelection } from "./inspector-values.js";

interface ContentPanelProps {
  readonly nodes: readonly Node[];
  readonly execute: EditorStore["execute"];
}

export const ContentPanel = ({ nodes, execute }: ContentPanelProps) => {
  const textNodes = nodes.filter((node) => node.type === "text");
  const source =
    textNodes.length === 0
      ? undefined
      : mixedValue(textNodes, (node) =>
          node.type === "text" ? node.props.text : "",
        );
  const [draft, setDraft] = useState(source ?? "");
  const cancelled = useRef(false);
  useEffect(() => {
    setDraft(source ?? "");
  }, [source]);
  if (source === undefined) return null;

  const commit = () => {
    if (draft === "Mixed" || draft === source) return;
    execute(
      updateSelection("Edit text", textNodes, (node) =>
        node.type === "text"
          ? { ...node, props: { ...node.props, text: draft } }
          : node,
      ),
    );
  };

  return (
    <section className="inspector-section">
      <h2>内容</h2>
      <label className="inspector-field inspector-field-wide">
        <span>文本内容</span>
        <textarea
          value={draft}
          rows={3}
          onFocus={() => {
            cancelled.current = false;
          }}
          onChange={(event) => {
            cancelled.current = false;
            setDraft(event.target.value);
          }}
          onBlur={() => {
            if (!cancelled.current) commit();
            cancelled.current = false;
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              commit();
            }
            if (event.key === "Escape") {
              event.preventDefault();
              cancelled.current = true;
              setDraft(source);
            }
          }}
        />
      </label>
    </section>
  );
};
