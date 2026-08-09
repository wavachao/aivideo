import {
  ProjectSchema,
  StoryPlanSchema,
  type Project,
  type StoryPlan,
} from "@scenesvg/schema";
import { getTemplate } from "@scenesvg/templates";
import { useRef } from "react";
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from "react-router-dom";

import { Storyboard } from "../features/storyboard/storyboard.js";
import { projectStorageKey, storyPlanStorageKey } from "./new-project.js";

type StoryScene = StoryPlan["scenes"][number];

const parsedStorage = <Value,>(
  key: string,
  parse: (
    value: unknown,
  ) => { success: true; data: Value } | { success: false },
): Value | undefined => {
  const stored = localStorage.getItem(key);
  if (stored === null) return undefined;
  try {
    const result = parse(JSON.parse(stored) as unknown);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
};

const generatedProject = (project: Project, scene: StoryScene): Project => {
  const composition = project.compositions[0];
  if (composition === undefined) throw new Error("PROJECT_COMPOSITION_MISSING");
  const generated = getTemplate("hook-title").create({
    sceneId: scene.id,
    composition: { width: composition.width, height: composition.height },
    brand: project.brand,
    slots: {
      eyebrow: scene.purpose,
      title: scene.screenText,
      subtitle: scene.narration.slice(0, 500),
    },
  });
  const nextScene = {
    ...generated,
    purpose: scene.purpose,
    durationFrames: scene.durationFrames,
    locked: scene.locked,
    nodes: generated.nodes.map((node) => ({
      ...node,
      sourceFactIds: scene.sourceFactIds,
    })),
  };
  const exists = project.scenes.some(({ id }) => id === scene.id);
  return ProjectSchema.parse({
    ...project,
    revision: project.revision + 1,
    scenes: exists
      ? project.scenes.map((entry) =>
          entry.id === scene.id ? nextScene : entry,
        )
      : [...project.scenes, nextScene],
    compositions: project.compositions.map((entry) => ({
      ...entry,
      sceneIds: entry.sceneIds.includes(scene.id)
        ? entry.sceneIds
        : [...entry.sceneIds, scene.id],
    })),
  });
};

const MissingStoryboard = () => (
  <main className="centered-page">
    <p className="eyebrow">STORYBOARD UNAVAILABLE</p>
    <h1>找不到这份本地分镜</h1>
    <p>请从新建项目流程重新生成。</p>
    <Link className="button button-primary" to="/projects/new">
      新建项目
    </Link>
  </main>
);

export const StoryboardRoute = () => {
  const { projectId } = useParams();
  const [search] = useSearchParams();
  const navigate = useNavigate();
  const failedOnce = useRef(new Set<string>());
  const project =
    projectId === undefined
      ? undefined
      : parsedStorage(projectStorageKey(projectId), (value) =>
          ProjectSchema.safeParse(value),
        );
  const plan =
    projectId === undefined
      ? undefined
      : parsedStorage(storyPlanStorageKey(projectId), (value) =>
          StoryPlanSchema.safeParse(value),
        );
  const projectRef = useRef<Project | undefined>(project);
  if (projectId === undefined || project === undefined || plan === undefined)
    return <MissingStoryboard />;
  const failureId = search.get("failOnce");

  return (
    <Storyboard
      initialPlan={plan}
      generateScene={(scene) => {
        if (failureId === scene.id && !failedOnce.current.has(scene.id)) {
          failedOnce.current.add(scene.id);
          return Promise.resolve({
            status: "failed",
            reason: "AI_OUTPUT_INVALID",
          });
        }
        const current = projectRef.current ?? project;
        const next = generatedProject(current, scene);
        projectRef.current = next;
        localStorage.setItem(
          projectStorageKey(projectId),
          JSON.stringify(next),
        );
        return Promise.resolve({ status: "ready" });
      }}
      onEnterEditor={() => {
        void navigate(`/projects/${projectId}/editor`);
      }}
    />
  );
};
