import createDOMPurify from "dompurify";
import { JSDOM } from "jsdom";

import { sha256 } from "./hash.js";
import {
  allowedSvgAttributes,
  inspectSvg,
  type SanitizationFinding,
  SvgSecurityError,
} from "./inspect-svg.js";
import { SVG_LIMITS } from "./limits.js";

const allowedTags = [
  "svg",
  "g",
  "defs",
  "path",
  "rect",
  "circle",
  "ellipse",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask",
  "filter",
  "feGaussianBlur",
  "feColorMatrix",
] as const;

export interface SanitizedSvg {
  readonly markup: string;
  readonly sha256: string;
  readonly removed: readonly SanitizationFinding[];
}

const rewriteLocalReferences = (input: string): string => {
  const document = new JSDOM(input, {
    contentType: "image/svg+xml",
  }).window.document;
  const ids = new Set(
    [...document.querySelectorAll("[id]")].flatMap((element) => {
      const id = element.getAttribute("id");
      return id === null ? [] : [id];
    }),
  );
  for (const element of document.querySelectorAll("*")) {
    for (const attribute of element.attributes) {
      const match = /^url\(#([A-Za-z][\w:.-]*)\)$/u.exec(attribute.value);
      const id = match?.[1];
      if (id === undefined || ids.has(id)) continue;
      const prefixed = `user-content-${id}`;
      if (ids.has(prefixed))
        element.setAttribute(attribute.name, `url(#${prefixed})`);
    }
  }
  return document.documentElement.outerHTML;
};

export const sanitizeSvg = (input: string): SanitizedSvg => {
  if (Buffer.byteLength(input, "utf8") > SVG_LIMITS.rawBytes)
    throw new SvgSecurityError("SVG_TOO_LARGE");
  const removed = inspectSvg(input);
  const window = new JSDOM("", { contentType: "text/html" }).window;
  const purifier = createDOMPurify(window);
  const markup = purifier.sanitize(input, {
    ALLOWED_TAGS: [...allowedTags],
    ALLOWED_ATTR: [...allowedSvgAttributes],
    NAMESPACE: "http://www.w3.org/2000/svg",
    SANITIZE_NAMED_PROPS: true,
  });
  const sanitized = rewriteLocalReferences(markup);
  const remaining = inspectSvg(sanitized);
  if (remaining.length > 0) throw new SvgSecurityError("SVG_MALFORMED");
  return { markup: sanitized, sha256: sha256(sanitized), removed };
};

export { SvgSecurityError } from "./inspect-svg.js";
