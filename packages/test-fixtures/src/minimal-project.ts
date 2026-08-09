import type { Project } from "@scenesvg/schema";

export const createMinimalProject = (): Project => ({
  schemaVersion: 1,
  id: "project-minimal",
  title: "Synthetic timeline fixture",
  revision: 0,
  fps: 30,
  brand: {
    colors: {
      background: "#FFFFFFFF",
      surface: "#EEEEEEFF",
      textPrimary: "#111111FF",
      textSecondary: "#555555FF",
      accent: "#3366FFFF",
      positive: "#118833FF",
      warning: "#CC7700FF",
    },
    fonts: { display: "Inter", body: "Inter", numeric: "Inter" },
    radius: 12,
  },
  compositions: [
    {
      id: "composition-1",
      width: 1080,
      height: 1920,
      sceneIds: ["scene-1", "scene-2"],
    },
  ],
  scenes: [
    {
      id: "scene-1",
      purpose: "Hook",
      templateId: "hook-title",
      durationFrames: 20,
      nodes: [
        {
          id: "rect-1",
          type: "rect",
          props: {
            x: 100,
            y: 200,
            width: 300,
            height: 180,
            rotation: 0,
            opacity: 1,
            fill: "brand.colors.accent",
            stroke: "#000000FF",
            strokeWidth: 0,
          },
          animations: [],
        },
      ],
    },
    {
      id: "scene-2",
      purpose: "Summary",
      templateId: "hook-title",
      durationFrames: 30,
      nodes: [
        {
          id: "text-1",
          type: "text",
          props: {
            x: 100,
            y: 200,
            rotation: 0,
            opacity: 1,
            text: "Synthetic summary",
            color: "brand.colors.textPrimary",
            fontFamily: "Inter",
            fontSize: 64,
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: 0,
            textAlign: "start",
            maxWidth: 880,
          },
          animations: [],
        },
      ],
    },
  ],
  assets: [],
  sourceFacts: [],
});
