import type { EvaluatedComposition } from "@scenesvg/timeline";
import { createElement, type ReactElement } from "react";

import { renderNodeForest, type RenderMode } from "./render-node.js";

export interface SvgCompositionProps {
  readonly value: EvaluatedComposition;
  readonly selectedNodeIds?: ReadonlySet<string>;
  readonly mode: RenderMode;
}

const EMPTY_SELECTION = new Set<string>();

export const SvgComposition = ({
  value,
  mode,
  selectedNodeIds = EMPTY_SELECTION,
}: SvgCompositionProps): ReactElement =>
  createElement(
    "svg",
    {
      xmlns: "http://www.w3.org/2000/svg",
      width: value.width,
      height: value.height,
      viewBox: [0, 0, value.width, value.height].join(" "),
      "data-composition-id": value.id,
      "data-scene-id": value.scene.id,
      "data-render-mode": mode,
    },
    renderNodeForest(value.nodes, mode, selectedNodeIds),
  );
