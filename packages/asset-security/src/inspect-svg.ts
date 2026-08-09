import { JSDOM } from "jsdom";

import { SVG_LIMITS } from "./limits.js";

const svgNamespace = "http://www.w3.org/2000/svg";

const allowedElements = new Set([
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
]);

export const allowedSvgAttributes = [
  "xmlns",
  "id",
  "viewBox",
  "x",
  "y",
  "x1",
  "x2",
  "y1",
  "y2",
  "width",
  "height",
  "rx",
  "ry",
  "cx",
  "cy",
  "r",
  "points",
  "d",
  "transform",
  "fill",
  "fill-opacity",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-linecap",
  "stroke-linejoin",
  "stroke-dasharray",
  "stroke-dashoffset",
  "opacity",
  "font-family",
  "font-size",
  "font-weight",
  "text-anchor",
  "dominant-baseline",
  "offset",
  "stop-color",
  "stop-opacity",
  "clip-path",
  "mask",
  "filter",
  "stdDeviation",
  "type",
  "values",
] as const;

const allowedAttributes = new Set<string>(allowedSvgAttributes);
const localReferenceAttributes = new Set([
  "fill",
  "stroke",
  "clip-path",
  "mask",
  "filter",
]);

export type SanitizationFindingCode =
  | "FORBIDDEN_ELEMENT"
  | "EVENT_ATTRIBUTE"
  | "LINK_ATTRIBUTE"
  | "STYLE_ATTRIBUTE"
  | "DATA_URL"
  | "FOREIGN_NAMESPACE"
  | "EXTERNAL_REFERENCE"
  | "UNKNOWN_ATTRIBUTE";

export interface SanitizationFinding {
  readonly code: SanitizationFindingCode;
  readonly target: string;
}

export type SvgSecurityErrorCode =
  | "SVG_TOO_LARGE"
  | "SVG_MALFORMED"
  | "DOCTYPE_REJECTED"
  | "TREE_TOO_DEEP"
  | "TOO_MANY_NODES"
  | "PATH_TOO_LONG";

export class SvgSecurityError extends Error {
  constructor(readonly code: SvgSecurityErrorCode) {
    super(code);
    this.name = "SvgSecurityError";
  }
}

const inspectAttribute = (
  element: Element,
  attribute: Attr,
): SanitizationFinding | undefined => {
  const name = attribute.name;
  const value = attribute.value.trim();
  if (name.toLowerCase().startsWith("on"))
    return { code: "EVENT_ATTRIBUTE", target: element.localName };
  if (name === "href" || name === "xlink:href")
    return { code: "LINK_ATTRIBUTE", target: element.localName };
  if (name === "style")
    return { code: "STYLE_ATTRIBUTE", target: element.localName };
  if (/data:/iu.test(value))
    return { code: "DATA_URL", target: element.localName };
  if (value.includes("url(") && !isLocalReference(name, value))
    return { code: "EXTERNAL_REFERENCE", target: element.localName };
  if (!allowedAttributes.has(name))
    return { code: "UNKNOWN_ATTRIBUTE", target: element.localName };
  return undefined;
};

const isLocalReference = (name: string, value: string): boolean =>
  localReferenceAttributes.has(name) &&
  /^url\(#[A-Za-z][\w:.-]*\)$/u.test(value);

const parseSvg = (input: string): Document => {
  try {
    const document = new JSDOM(input, {
      contentType: "image/svg+xml",
    }).window.document;
    if (document.documentElement.localName !== "svg")
      throw new SvgSecurityError("SVG_MALFORMED");
    return document;
  } catch (error) {
    if (error instanceof SvgSecurityError) throw error;
    throw new SvgSecurityError("SVG_MALFORMED");
  }
};

export const inspectSvg = (input: string): readonly SanitizationFinding[] => {
  if (/<!DOCTYPE|<!ENTITY/iu.test(input))
    throw new SvgSecurityError("DOCTYPE_REJECTED");
  const document = parseSvg(input);
  const findings: SanitizationFinding[] = [];
  const stack: { readonly element: Element; readonly depth: number }[] = [
    { element: document.documentElement, depth: 1 },
  ];
  let nodes = 0;
  while (stack.length > 0) {
    const current = stack.pop();
    if (current === undefined) break;
    nodes += 1;
    if (nodes > SVG_LIMITS.nodes) throw new SvgSecurityError("TOO_MANY_NODES");
    if (current.depth > SVG_LIMITS.depth)
      throw new SvgSecurityError("TREE_TOO_DEEP");
    findings.push(...inspectElement(current.element));
    for (const child of current.element.children)
      stack.push({ element: child, depth: current.depth + 1 });
  }
  return findings;
};

const inspectElement = (element: Element): SanitizationFinding[] => {
  if (element.namespaceURI !== svgNamespace)
    return [{ code: "FOREIGN_NAMESPACE", target: element.localName }];
  const findings: SanitizationFinding[] = [];
  if (!allowedElements.has(element.localName))
    findings.push({ code: "FORBIDDEN_ELEMENT", target: element.localName });
  if (
    element.localName === "path" &&
    (element.getAttribute("d")?.length ?? 0) > SVG_LIMITS.pathDataLength
  )
    throw new SvgSecurityError("PATH_TOO_LONG");
  for (const attribute of element.attributes) {
    const finding = inspectAttribute(element, attribute);
    if (finding !== undefined) findings.push(finding);
  }
  return findings;
};
