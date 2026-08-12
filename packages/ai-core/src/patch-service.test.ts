import type { AiPatch, Project } from "@scenesvg/schema";
import { createMinimalProject } from "@scenesvg/test-fixtures";
import { describe, expect, it } from "vitest";

import {
  applyPatch,
  FakeAiProvider,
  InMemoryPatchPreviewStore,
  PatchSecurityError,
  PatchService,
  validatePatchScope,
} from "./index.js";

const textPatch = (overrides: Partial<AiPatch> = {}): AiPatch => ({
  id: "provider-patch",
  baseRevision: 0,
  targetIds: ["text-1"],
  operations: [
    {
      op: "replace",
      path: "/scenes/scene-2/nodes/text-1/props/text",
      value: "Shorter summary",
    },
  ],
  reason: "provider prose must not be trusted",
  expectedVisualChange: "provider prose must not be trusted",
  warnings: ["provider prose must not be trusted"],
  ...overrides,
});

const validated = (project: Project, patch: AiPatch) =>
  validatePatchScope({
    project,
    patch,
    allowedTargetIds: new Set(["text-1"]),
    baseRevision: 0,
  });

describe("patch security", () => {
  it("applies an allowed selected-node property edit", () => {
    const project = createMinimalProject();
    const result = applyPatch({
      project,
      patch: validated(project, textPatch()),
    });
    const text = result.scenes[1]?.nodes[0];

    expect(text?.type === "text" ? text.props.text : undefined).toBe(
      "Shorter summary",
    );
  });

  it.each([
    {
      name: "sibling escape",
      patch: textPatch({
        operations: [
          {
            op: "replace",
            path: "/scenes/scene-1/nodes/rect-1/props/opacity",
            value: 0,
          },
        ],
      }),
    },
    {
      name: "parent escape",
      patch: textPatch({
        operations: [
          {
            op: "replace",
            path: "/scenes/scene-2/durationFrames",
            value: 1,
          },
        ],
      }),
    },
    {
      name: "missing node",
      patch: textPatch({
        targetIds: ["missing-node"],
        operations: [
          {
            op: "replace",
            path: "/scenes/scene-2/nodes/missing-node/props/opacity",
            value: 0,
          },
        ],
      }),
    },
  ])("rejects $name", ({ patch }) => {
    const project = createMinimalProject();
    expect(() => validated(project, patch)).toThrow(
      expect.objectContaining({ code: "AI_PATCH_OUT_OF_SCOPE" }),
    );
  });

  it("rejects edits to locked scenes and nodes", () => {
    const project = createMinimalProject();
    const scene = project.scenes[1];
    const node = scene?.nodes[0];
    if (scene === undefined || node === undefined)
      throw new Error("Fixture is incomplete.");
    project.scenes[1] = {
      ...scene,
      nodes: [{ ...node, locked: true }],
    };

    expect(() => validated(project, textPatch())).toThrow(
      expect.objectContaining({ code: "AI_PATCH_OUT_OF_SCOPE" }),
    );
  });

  it("rejects missing or locked scene targets and extra declared targets", () => {
    const project = createMinimalProject();
    const locked = project.scenes[1];
    if (locked === undefined) throw new Error("Fixture is incomplete.");
    project.scenes[1] = { ...locked, locked: true };
    expect(() => validated(project, textPatch())).toThrow(
      expect.objectContaining({ code: "AI_PATCH_OUT_OF_SCOPE" }),
    );

    const clean = createMinimalProject();
    expect(() =>
      validatePatchScope({
        project: clean,
        patch: textPatch({
          operations: [
            {
              op: "replace",
              path: "/scenes/missing-scene/nodes/text-1/props/text",
              value: "missing",
            },
          ],
        }),
        allowedTargetIds: new Set(["text-1"]),
        baseRevision: 0,
      }),
    ).toThrow(expect.objectContaining({ code: "AI_PATCH_OUT_OF_SCOPE" }));
    expect(() =>
      validatePatchScope({
        project: clean,
        patch: textPatch({ targetIds: ["text-1", "rect-1"] }),
        allowedTargetIds: new Set(["text-1"]),
        baseRevision: 0,
      }),
    ).toThrow(expect.objectContaining({ code: "AI_PATCH_OUT_OF_SCOPE" }));
  });

  it.each([
    {
      op: "replace",
      path: "/scenes/scene-2/nodes/text-1/props/color",
      value: "url(https://attacker.invalid/a.svg)",
    },
    { op: "remove", path: "/scenes/scene-2" },
  ])("rejects asset injection and scene deletion", async (operation) => {
    const project = createMinimalProject();
    const provider = new FakeAiProvider({
      patch: [{ ...textPatch(), operations: [operation] }],
    });
    const service = new PatchService(provider, new InMemoryPatchPreviewStore());

    await expect(
      service.preview({
        workspaceId: "workspace-a",
        project,
        instruction: "unsafe",
        baseRevision: 0,
        targetIds: ["text-1"],
      }),
    ).rejects.toMatchObject({ code: "AI_OUTPUT_INVALID" });
  });

  it("rejects a stale base revision", () => {
    const project = createMinimalProject();
    expect(() =>
      validatePatchScope({
        project,
        patch: textPatch({ baseRevision: 1 }),
        allowedTargetIds: new Set(["text-1"]),
        baseRevision: 0,
      }),
    ).toThrow(expect.objectContaining({ code: "PROJECT_REVISION_CONFLICT" }));
  });

  it("rejects expired and tampered preview IDs", async () => {
    let now = 1_000;
    const store = new InMemoryPatchPreviewStore();
    const service = new PatchService(
      new FakeAiProvider({ patch: [textPatch()] }),
      store,
      () => now,
    );
    const project = createMinimalProject();
    const preview = await service.preview({
      workspaceId: "workspace-a",
      project,
      instruction: "shorten",
      baseRevision: 0,
      targetIds: ["text-1"],
    });

    await expect(
      service.apply({
        workspaceId: "workspace-a",
        project,
        patchId: `${preview.patchId}-tampered`,
      }),
    ).rejects.toMatchObject({ code: "PATCH_NOT_FOUND" });
    now = preview.expiresAt;
    await expect(
      service.apply({
        workspaceId: "workspace-a",
        project,
        patchId: preview.patchId,
      }),
    ).rejects.toMatchObject({ code: "PATCH_EXPIRED" });
  });

  it("applies only the immutable server copy and returns stable summaries", async () => {
    const store = new InMemoryPatchPreviewStore();
    const service = new PatchService(
      new FakeAiProvider({ patch: [textPatch()] }),
      store,
      () => 5_000,
    );
    const project = createMinimalProject();
    const preview = await service.preview({
      workspaceId: "workspace-a",
      project,
      instruction: "private user instruction",
      baseRevision: 0,
      targetIds: ["text-1"],
    });
    const stored = await store.read(preview.patchId);
    if (stored === undefined) throw new Error("Preview was not stored.");
    stored.patch.operations[0] = {
      op: "replace",
      path: "/scenes/scene-2/nodes/text-1/props/text",
      value: "tampered client value",
    };
    const result = await service.apply({
      workspaceId: "workspace-a",
      project,
      patchId: preview.patchId,
    });
    const node = result.project.scenes[1]?.nodes[0];

    expect(node?.type === "text" ? node.props.text : undefined).toBe(
      "Shorter summary",
    );
    expect(preview).toMatchObject({
      changes: [{ targetId: "text-1", property: "text", operation: "replace" }],
      warnings: [],
    });
    expect(JSON.stringify(preview)).not.toContain("provider prose");
    expect(JSON.stringify(preview)).not.toContain("private user instruction");
  });

  it("summarizes a scene-duration preview without provider prose", async () => {
    const project = createMinimalProject();
    const durationPatch = textPatch({
      targetIds: ["scene-2"],
      operations: [
        {
          op: "replace",
          path: "/scenes/scene-2/durationFrames",
          value: 45,
        },
      ],
    });
    const preview = await new PatchService(
      new FakeAiProvider({ patch: [durationPatch] }),
      new InMemoryPatchPreviewStore(),
    ).preview({
      workspaceId: "workspace-a",
      project,
      instruction: "shorten scene",
      baseRevision: 0,
      targetIds: ["scene-2"],
    });

    expect(preview.changes).toEqual([
      {
        targetId: "scene-2",
        property: "durationFrames",
        operation: "replace",
      },
    ]);
  });

  it("isolates previews by workspace and project", async () => {
    const service = new PatchService(
      new FakeAiProvider({ patch: [textPatch()] }),
      new InMemoryPatchPreviewStore(),
    );
    const project = createMinimalProject();
    const preview = await service.preview({
      workspaceId: "workspace-a",
      project,
      instruction: "shorten",
      baseRevision: 0,
      targetIds: ["text-1"],
    });

    await expect(
      service.apply({
        workspaceId: "workspace-b",
        project,
        patchId: preview.patchId,
      }),
    ).rejects.toMatchObject({ code: "PATCH_NOT_FOUND" });
    await expect(
      service.apply({
        workspaceId: "workspace-a",
        project: { ...project, id: "another-project" },
        patchId: preview.patchId,
      }),
    ).rejects.toMatchObject({ code: "PATCH_NOT_FOUND" });
  });

  it("rejects stale preview requests and immutable-store collisions", async () => {
    const store = new InMemoryPatchPreviewStore();
    const project = createMinimalProject();
    const service = new PatchService(
      new FakeAiProvider({ patch: [textPatch()] }),
      store,
    );
    await expect(
      service.preview({
        workspaceId: "workspace-a",
        project,
        instruction: "stale",
        baseRevision: 1,
        targetIds: ["text-1"],
      }),
    ).rejects.toMatchObject({ code: "PROJECT_REVISION_CONFLICT" });

    const stored = {
      patchId: "patch-collision",
      workspaceId: "workspace-a",
      projectId: project.id,
      patch: textPatch({ id: "patch-collision" }),
      expiresAt: 10_000,
      contentHash: "hash",
    };
    await store.save(stored);
    await expect(store.save(stored)).rejects.toMatchObject({
      code: "PATCH_TAMPERED",
    });
  });

  it("rejects a tampered server record", async () => {
    const project = createMinimalProject();
    const tampered = {
      patchId: "patch-tampered",
      workspaceId: "workspace-a",
      projectId: project.id,
      patch: textPatch({ id: "patch-tampered" }),
      expiresAt: Number.MAX_SAFE_INTEGER,
      contentHash: "not-the-content-hash",
    };
    const service = new PatchService(new FakeAiProvider(), {
      save: () => Promise.resolve(),
      read: () => Promise.resolve(tampered),
    });

    await expect(
      service.apply({
        workspaceId: "workspace-a",
        project,
        patchId: tampered.patchId,
      }),
    ).rejects.toMatchObject({ code: "PATCH_TAMPERED" });
  });

  it("rolls back atomically when a later operation is invalid", () => {
    const project = createMinimalProject();
    const before = structuredClone(project);
    const patch = textPatch({
      operations: [
        ...textPatch().operations,
        {
          op: "replace",
          path: "/scenes/scene-2/nodes/text-1/props/fontSize",
          value: -1,
        },
      ],
    });

    expect(() =>
      applyPatch({ project, patch: validated(project, patch) }),
    ).toThrow(PatchSecurityError);
    expect(project).toEqual(before);
  });
});
