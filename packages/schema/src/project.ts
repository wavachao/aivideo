import { z } from "zod";

import { SceneSvgValidationError, validationIssuesFromZod } from "./errors.js";
import { SceneSchema } from "./nodes.js";
import {
  BrandTokensSchema,
  idSchema,
  positiveDimensionSchema,
} from "./primitives.js";

const compositionSchema = z
  .object({
    id: idSchema,
    width: positiveDimensionSchema,
    height: positiveDimensionSchema,
    sceneIds: z.array(idSchema).min(1).max(20),
  })
  .strict();

const assetSchema = z
  .object({
    id: idSchema,
    kind: z.enum(["svg", "image", "audio", "font"]),
    mediaType: z.string().min(1).max(128),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    byteLength: z.number().int().nonnegative(),
  })
  .strict();

const sourceFactSchema = z
  .object({
    id: idSchema,
    text: z.string().min(1).max(8_000),
    needsVerification: z.boolean(),
  })
  .strict();

const ProjectDataSchema = z
  .object({
    schemaVersion: z.literal(1),
    id: idSchema,
    title: z.string().min(1).max(256),
    revision: z.number().int().nonnegative(),
    fps: z.union([z.literal(24), z.literal(25), z.literal(30)]),
    brand: BrandTokensSchema,
    compositions: z.array(compositionSchema).min(1),
    scenes: z.array(SceneSchema).min(1).max(20),
    assets: z.array(assetSchema),
    sourceFacts: z.array(sourceFactSchema),
    seed: z.number().int().nonnegative().optional(),
  })
  .strict();

export type Project = z.infer<typeof ProjectDataSchema>;

type RefinementContext = Parameters<
  Parameters<typeof ProjectDataSchema.superRefine>[0]
>[1];

const addReferenceIssue = (context: RefinementContext, path: PropertyKey[]) => {
  context.addIssue({
    code: "custom",
    message: "Referenced ID does not exist.",
    path,
  });
};

export const ProjectSchema: z.ZodType<Project> = ProjectDataSchema.superRefine(
  (project, context) => {
    const registeredIds = new Set<string>();
    const registerId = (id: string, path: PropertyKey[]) => {
      if (registeredIds.has(id)) {
        context.addIssue({
          code: "custom",
          message: "ID must be globally unique.",
          path,
        });
      }
      registeredIds.add(id);
    };

    registerId(project.id, ["id"]);
    project.compositions.forEach((composition, compositionIndex) => {
      registerId(composition.id, ["compositions", compositionIndex, "id"]);
    });
    project.scenes.forEach((scene, sceneIndex) => {
      registerId(scene.id, ["scenes", sceneIndex, "id"]);
      scene.nodes.forEach((node, nodeIndex) => {
        registerId(node.id, ["scenes", sceneIndex, "nodes", nodeIndex, "id"]);
        node.animations.forEach((track, trackIndex) => {
          if (track.id !== undefined) {
            registerId(track.id, [
              "scenes",
              sceneIndex,
              "nodes",
              nodeIndex,
              "animations",
              trackIndex,
              "id",
            ]);
          }
        });
        if (node.type === "chart") {
          node.props.series.forEach((series, seriesIndex) => {
            registerId(series.id, [
              "scenes",
              sceneIndex,
              "nodes",
              nodeIndex,
              "props",
              "series",
              seriesIndex,
              "id",
            ]);
          });
        }
      });
    });
    project.assets.forEach((asset, assetIndex) => {
      registerId(asset.id, ["assets", assetIndex, "id"]);
    });
    project.sourceFacts.forEach((fact, factIndex) => {
      registerId(fact.id, ["sourceFacts", factIndex, "id"]);
    });

    validateReferences(project, context);
  },
);

const validateReferences = (project: Project, context: RefinementContext) => {
  const sceneIds = new Set(project.scenes.map((scene) => scene.id));
  const assetIds = new Set(project.assets.map((asset) => asset.id));
  const sourceFactIds = new Set(project.sourceFacts.map((fact) => fact.id));

  validateCompositionReferences(project, context, sceneIds);
  project.scenes.forEach((scene, sceneIndex) => {
    const nodeIds = new Set(scene.nodes.map((node) => node.id));
    scene.nodes.forEach((node, nodeIndex) => {
      validateNodeReferences({
        node,
        nodeIndex,
        sceneIndex,
        nodeIds,
        assetIds,
        sourceFactIds,
        context,
      });
    });
  });
};

const validateCompositionReferences = (
  project: Project,
  context: RefinementContext,
  sceneIds: ReadonlySet<string>,
) => {
  project.compositions.forEach((composition, compositionIndex) => {
    composition.sceneIds.forEach((sceneId, sceneIdIndex) => {
      if (!sceneIds.has(sceneId)) {
        addReferenceIssue(context, [
          "compositions",
          compositionIndex,
          "sceneIds",
          sceneIdIndex,
        ]);
      }
    });
  });
};

interface NodeReferenceInput {
  readonly node: Project["scenes"][number]["nodes"][number];
  readonly nodeIndex: number;
  readonly sceneIndex: number;
  readonly nodeIds: ReadonlySet<string>;
  readonly assetIds: ReadonlySet<string>;
  readonly sourceFactIds: ReadonlySet<string>;
  readonly context: RefinementContext;
}

const validateNodeReferences = ({
  node,
  nodeIndex,
  sceneIndex,
  nodeIds,
  assetIds,
  sourceFactIds,
  context,
}: NodeReferenceInput) => {
  node.sourceFactIds?.forEach((sourceFactId, sourceFactIndex) => {
    if (!sourceFactIds.has(sourceFactId)) {
      addReferenceIssue(context, [
        "scenes",
        sceneIndex,
        "nodes",
        nodeIndex,
        "sourceFactIds",
        sourceFactIndex,
      ]);
    }
  });

  if (node.type === "image") {
    if (!assetIds.has(node.props.assetId)) {
      addReferenceIssue(context, [
        "scenes",
        sceneIndex,
        "nodes",
        nodeIndex,
        "props",
        "assetId",
      ]);
    }
  }

  if (node.type === "icon" && node.props.assetId !== undefined) {
    if (!assetIds.has(node.props.assetId)) {
      addReferenceIssue(context, [
        "scenes",
        sceneIndex,
        "nodes",
        nodeIndex,
        "props",
        "assetId",
      ]);
    }
  }

  if (node.type === "group") {
    node.props.childIds.forEach((childId, childIndex) => {
      if (childId === node.id || !nodeIds.has(childId)) {
        addReferenceIssue(context, [
          "scenes",
          sceneIndex,
          "nodes",
          nodeIndex,
          "props",
          "childIds",
          childIndex,
        ]);
      }
    });
  }

  if (node.type === "mask") {
    for (const property of ["contentNodeId", "maskNodeId"] as const) {
      if (
        node.props[property] === node.id ||
        !nodeIds.has(node.props[property])
      ) {
        addReferenceIssue(context, [
          "scenes",
          sceneIndex,
          "nodes",
          nodeIndex,
          "props",
          property,
        ]);
      }
    }
  }
};

export const parseProject = (input: unknown): Project => {
  const result = ProjectSchema.safeParse(input);
  if (!result.success) {
    throw new SceneSvgValidationError(
      "VALIDATION_FAILED",
      validationIssuesFromZod(result.error),
    );
  }
  return result.data;
};
