import type { EvaluatedComposition } from "@scenesvg/timeline";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { SvgComposition } from "./svg-composition.js";

export const renderStaticSvg = (value: EvaluatedComposition): string =>
  renderToStaticMarkup(
    createElement(SvgComposition, { value, mode: "export" }),
  );
