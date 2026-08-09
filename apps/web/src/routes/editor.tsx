import { ProjectSchema, type Project } from "@scenesvg/schema";
import { Link, useParams } from "react-router-dom";

import { EditorLayout } from "../features/editor/editor-layout.js";
import { EditorProvider } from "../features/editor/editor-provider.js";
import { projectStorageKey } from "./new-project.js";

const readProject = (projectId: string | undefined): Project | undefined => {
  if (projectId === undefined) return undefined;
  const stored = localStorage.getItem(projectStorageKey(projectId));
  if (stored === null) return undefined;
  try {
    const result = ProjectSchema.safeParse(JSON.parse(stored) as unknown);
    return result.success ? result.data : undefined;
  } catch {
    return undefined;
  }
};

const MissingProject = () => (
  <main className="centered-page">
    <p className="eyebrow">PROJECT UNAVAILABLE</p>
    <h1>找不到这个本地项目</h1>
    <p>它可能来自另一台设备，或已从浏览器数据中移除。</p>
    <Link className="button button-primary" to="/projects/new">
      新建项目
    </Link>
  </main>
);

export const EditorRoute = () => {
  const { projectId } = useParams();
  const project = readProject(projectId);
  if (project === undefined) return <MissingProject />;
  return (
    <EditorProvider project={project}>
      <EditorLayout storageKey={projectStorageKey(project.id)} />
    </EditorProvider>
  );
};
