import { describe, expect, it } from "vitest";
import { z } from "zod";

import {
  getTemplate,
  SceneTemplateRegistry,
  templateIds,
  type SceneTemplate,
} from "./index.js";
import type { TemplateError } from "./index.js";

const stubTemplate = (id: string): SceneTemplate => ({
  id,
  slotSchema: z.object({ title: z.string() }),
  create: () => ({
    id: "stub-scene",
    purpose: "Hook",
    templateId: id,
    durationFrames: 30,
    nodes: [],
  }),
});

describe("SceneTemplateRegistry", () => {
  it("exposes the first three stable template IDs", () => {
    expect(templateIds).toEqual(["hook-title", "kpi", "three-point-list"]);
    expect(templateIds.map((id) => getTemplate(id).id)).toEqual(templateIds);
  });

  it("rejects duplicate registration with a stable code", () => {
    const registry = new SceneTemplateRegistry();
    registry.register(stubTemplate("duplicate"));
    expect(() => {
      registry.register(stubTemplate("duplicate"));
    }).toThrow(
      expect.objectContaining<Partial<TemplateError>>({
        code: "TEMPLATE_DUPLICATE",
      }),
    );
  });

  it("rejects unknown IDs with a stable code", () => {
    expect(() => getTemplate("missing-template")).toThrow(
      expect.objectContaining<Partial<TemplateError>>({
        code: "TEMPLATE_NOT_FOUND",
      }),
    );
  });

  it("rejects missing required slots before creating a scene", () => {
    const template = getTemplate("hook-title");
    expect(() =>
      template.create({
        sceneId: "scene-missing-slot",
        composition: { width: 1080, height: 1920 },
        slots: {},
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
      }),
    ).toThrow(
      expect.objectContaining<Partial<TemplateError>>({
        code: "TEMPLATE_SLOTS_INVALID",
      }),
    );
  });
});
