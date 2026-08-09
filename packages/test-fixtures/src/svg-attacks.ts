export interface SvgAttackFixture {
  readonly name: string;
  readonly markup: string;
  readonly finding: string;
}

const nestedGroups = (depth: number): string =>
  `${"<g>".repeat(depth)}<rect width="1" height="1"/>${"</g>".repeat(depth)}`;

export const svgAttackFixtures: readonly SvgAttackFixture[] = [
  {
    name: "script element",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    finding: "FORBIDDEN_ELEMENT",
  },
  {
    name: "event attribute",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect/></svg>',
    finding: "EVENT_ATTRIBUTE",
  },
  {
    name: "foreign object",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><iframe/></foreignObject></svg>',
    finding: "FORBIDDEN_ELEMENT",
  },
  {
    name: "external href",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="a" href="https://attacker.invalid/x"/></svg>',
    finding: "LINK_ATTRIBUTE",
  },
  {
    name: "CSS URL",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg"><rect style="fill:url(https://attacker.invalid/x)"/></svg>',
    finding: "STYLE_ATTRIBUTE",
  },
  {
    name: "data URL",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg"><a href="data:text/html,attack"><text>x</text></a></svg>',
    finding: "FORBIDDEN_ELEMENT",
  },
  {
    name: "namespace confusion",
    markup:
      '<svg xmlns="http://www.w3.org/2000/svg" xmlns:x="urn:evil"><x:script>alert(1)</x:script></svg>',
    finding: "FOREIGN_NAMESPACE",
  },
  {
    name: "doctype entity",
    markup:
      '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"><text>&xxe;</text></svg>',
    finding: "DOCTYPE_REJECTED",
  },
  {
    name: "deep tree",
    markup: `<svg xmlns="http://www.w3.org/2000/svg">${nestedGroups(65)}</svg>`,
    finding: "TREE_TOO_DEEP",
  },
  {
    name: "oversized path",
    markup: `<svg xmlns="http://www.w3.org/2000/svg"><path d="M${"0".repeat(200_001)}"/></svg>`,
    finding: "PATH_TOO_LONG",
  },
];

export const validLocalReferenceSvg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100">
  <defs>
    <linearGradient id="gradient"><stop offset="0" stop-color="#fff"/></linearGradient>
    <clipPath id="clip"><rect width="90" height="90"/></clipPath>
    <mask id="mask"><rect width="100" height="100" fill="#fff"/></mask>
  </defs>
  <rect width="100" height="100" fill="url(#gradient)" clip-path="url(#clip)" mask="url(#mask)"/>
</svg>`;
