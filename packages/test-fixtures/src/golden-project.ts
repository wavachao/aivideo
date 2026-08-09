import type { AnimationTrack, Node, Project } from "@scenesvg/schema";

const positionTrack: AnimationTrack = {
  id: "track-position",
  preset: "slide",
  property: "position",
  keyframes: [
    { frame: 0, value: [120, 320] },
    { frame: 24, value: [120, 240], easing: "ease-out" },
  ],
};

const sceneOneNodes: Node[] = [
  {
    id: "golden-text",
    name: "Hostile title",
    type: "text",
    sourceFactIds: ["fact-golden"],
    props: {
      x: 120,
      y: 240,
      rotation: 0,
      opacity: 1,
      text: '<script>alert("never")</script> Safe & editable',
      color: "brand.colors.textPrimary",
      fontFamily: "Inter",
      fontSize: 72,
      fontWeight: 800,
      lineHeight: 1.1,
      letterSpacing: -1,
      textAlign: "start",
      maxWidth: 760,
    },
    animations: [
      positionTrack,
      {
        id: "track-text-reveal",
        preset: "text-reveal",
        property: "textReveal",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 30, value: 1, easing: "linear" },
        ],
      },
    ],
  },
  {
    id: "golden-rect",
    name: "Metric card",
    type: "rect",
    props: {
      x: 120,
      y: 520,
      width: 440,
      height: 260,
      radius: 32,
      rotation: 0,
      opacity: 1,
      fill: "brand.colors.accent",
      stroke: "brand.colors.surface",
      strokeWidth: 4,
    },
    animations: [
      {
        id: "track-scale",
        preset: "pop",
        property: "scale",
        keyframes: [
          { frame: 0, value: [0.8, 0.8] },
          { frame: 20, value: [1, 1], easing: "spring-soft" },
        ],
      },
      {
        id: "track-rotation",
        preset: "emphasis",
        property: "rotation",
        keyframes: [
          { frame: 0, value: -4 },
          { frame: 20, value: 0, easing: "ease-out" },
        ],
      },
      {
        id: "track-fill",
        preset: "color-shift",
        property: "fill",
        keyframes: [
          { frame: 0, value: "brand.colors.accent" },
          { frame: 40, value: "brand.colors.positive", easing: "ease-in-out" },
        ],
      },
    ],
  },
  {
    id: "golden-ellipse",
    name: "Orbit",
    type: "ellipse",
    props: {
      x: 660,
      y: 540,
      radiusX: 150,
      radiusY: 110,
      rotation: 0,
      opacity: 1,
      fill: "brand.colors.surface",
      stroke: "brand.colors.warning",
      strokeWidth: 8,
    },
    animations: [
      {
        id: "track-opacity",
        preset: "fade",
        property: "opacity",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 18, value: 1, easing: "ease-in" },
        ],
      },
      {
        id: "track-stroke",
        preset: "color-shift",
        property: "stroke",
        keyframes: [
          { frame: 0, value: "brand.colors.warning" },
          { frame: 40, value: "brand.colors.accent", easing: "ease-in-out" },
        ],
      },
    ],
  },
  {
    id: "golden-group",
    name: "Metric cluster",
    type: "group",
    props: {
      x: 24,
      y: 32,
      rotation: 2,
      opacity: 0.95,
      scaleX: 1,
      scaleY: 1,
      childIds: ["golden-rect", "golden-ellipse"],
    },
    animations: [],
  },
];

const sceneTwoNodes: Node[] = [
  {
    id: "golden-line",
    name: "Guide line",
    type: "line",
    props: {
      x: 120,
      y: 260,
      x2: 880,
      y2: 260,
      rotation: 0,
      opacity: 1,
      stroke: "brand.colors.textSecondary",
      strokeWidth: 6,
      strokeDashoffset: 40,
    },
    animations: [
      {
        id: "track-stroke-dashoffset",
        preset: "draw",
        property: "strokeDashoffset",
        keyframes: [
          { frame: 0, value: 40 },
          { frame: 36, value: 0, easing: "linear" },
        ],
      },
    ],
  },
  {
    id: "golden-path",
    name: "Growth path",
    type: "path",
    props: {
      x: 120,
      y: 360,
      d: "M0 180 C180 40 420 260 760 0",
      rotation: 0,
      opacity: 1,
      fill: "#00000000",
      stroke: "brand.colors.accent",
      strokeWidth: 10,
      pathProgress: 0,
    },
    animations: [
      {
        id: "track-path-progress",
        preset: "draw",
        property: "pathProgress",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 42, value: 1, easing: "ease-in-out" },
        ],
      },
    ],
  },
  {
    id: "golden-icon",
    name: "Arrow icon",
    type: "icon",
    props: {
      x: 820,
      y: 320,
      width: 64,
      height: 64,
      rotation: 0,
      opacity: 1,
      fill: "brand.colors.positive",
      pathData: "M4 32 H52 M36 12 L56 32 L36 52",
    },
    animations: [],
  },
  {
    id: "golden-chart",
    name: "Quarterly chart",
    type: "chart",
    props: {
      x: 120,
      y: 720,
      width: 760,
      height: 360,
      rotation: 0,
      opacity: 1,
      chartType: "bar",
      labels: ["Q1", "Q2", "Q3"],
      series: [
        {
          id: "golden-series",
          label: "Revenue",
          values: [24, 38, 52],
          color: "brand.colors.accent",
        },
      ],
      showLegend: true,
    },
    animations: [
      {
        id: "track-number-value",
        preset: "count-up",
        property: "numberValue",
        keyframes: [
          { frame: 0, value: 0 },
          { frame: 42, value: 52, easing: "ease-out" },
        ],
      },
    ],
  },
];

const sceneThreeNodes: Node[] = [
  {
    id: "golden-image",
    name: "Product image",
    type: "image",
    props: {
      x: 160,
      y: 300,
      width: 760,
      height: 760,
      rotation: 0,
      opacity: 1,
      assetId: "asset-golden-image",
      fit: "cover",
    },
    animations: [],
  },
  {
    id: "golden-mask-shape",
    name: "Mask shape",
    type: "rect",
    props: {
      x: 160,
      y: 300,
      width: 760,
      height: 760,
      radius: 96,
      rotation: 0,
      opacity: 1,
      fill: "#FFFFFFFF",
      stroke: "#FFFFFFFF",
      strokeWidth: 0,
    },
    animations: [],
  },
  {
    id: "golden-mask",
    name: "Product mask",
    type: "mask",
    props: {
      x: 0,
      y: 0,
      rotation: 0,
      opacity: 1,
      contentNodeId: "golden-image",
      maskNodeId: "golden-mask-shape",
    },
    animations: [],
  },
];

const GOLDEN_PROJECT: Project = {
  schemaVersion: 1,
  id: "project-golden",
  title: "Synthetic golden scene pipeline",
  revision: 0,
  fps: 30,
  seed: 20260809,
  brand: {
    colors: {
      background: "#F8FAFCFF",
      surface: "#E2E8F0FF",
      textPrimary: "#0F172AFF",
      textSecondary: "#475569FF",
      accent: "#2563EBFF",
      positive: "#16A34AFF",
      warning: "#D97706FF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "Inter" },
    radius: 24,
  },
  compositions: [
    {
      id: "composition-portrait",
      width: 1080,
      height: 1920,
      sceneIds: ["golden-scene-1", "golden-scene-2", "golden-scene-3"],
    },
    {
      id: "composition-landscape",
      width: 1920,
      height: 1080,
      sceneIds: ["golden-scene-1", "golden-scene-2", "golden-scene-3"],
    },
    {
      id: "composition-square",
      width: 1080,
      height: 1080,
      sceneIds: ["golden-scene-1", "golden-scene-2", "golden-scene-3"],
    },
  ],
  scenes: [
    {
      id: "golden-scene-1",
      purpose: "Hook",
      templateId: "hook-title",
      durationFrames: 60,
      nodes: sceneOneNodes,
    },
    {
      id: "golden-scene-2",
      purpose: "Evidence",
      templateId: "kpi",
      durationFrames: 60,
      nodes: sceneTwoNodes,
    },
    {
      id: "golden-scene-3",
      purpose: "CTA",
      templateId: "three-point-list",
      durationFrames: 60,
      nodes: sceneThreeNodes,
    },
  ],
  assets: [
    {
      id: "asset-golden-image",
      kind: "image",
      mediaType: "image/png",
      sha256:
        "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
      byteLength: 4096,
    },
  ],
  sourceFacts: [
    {
      id: "fact-golden",
      text: "Synthetic fixture content only.",
      needsVerification: false,
    },
  ],
  audioTracks: [],
  captions: [],
  layoutOverrides: [],
};

export const createGoldenProject = (): Project =>
  structuredClone(GOLDEN_PROJECT);
