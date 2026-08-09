import type { Project } from "@scenesvg/schema";
import { Link, useNavigate } from "react-router-dom";

import { NewProjectForm } from "../features/new-project/new-project-form.js";
import { createLocalStoryPlan } from "../features/storyboard/create-local-story-plan.js";

export const projectStorageKey = (projectId: string) =>
  `scenesvg:project:${projectId}`;
export const storyPlanStorageKey = (projectId: string) =>
  `scenesvg:story-plan:${projectId}`;

export const NewProjectRoute = () => {
  const navigate = useNavigate();
  const created = (project: Project) => {
    localStorage.setItem(
      projectStorageKey(project.id),
      JSON.stringify(project),
    );
    void navigate(`/projects/${project.id}/editor`);
  };
  const storyboardCreated = (project: Project) => {
    localStorage.setItem(
      projectStorageKey(project.id),
      JSON.stringify(project),
    );
    localStorage.setItem(
      storyPlanStorageKey(project.id),
      JSON.stringify(createLocalStoryPlan(project)),
    );
    void navigate(`/projects/${project.id}/storyboard`);
  };

  return (
    <main className="new-project-page">
      <header className="page-header">
        <Link className="brand-mark" to="/" aria-label="SceneSVG 首页">
          <span aria-hidden="true">S</span>
          SceneSVG
        </Link>
        <span className="privacy-badge">本地优先 · 默认不上传</span>
      </header>
      <section className="wizard-intro">
        <p className="eyebrow">NEW PROJECT</p>
        <h1>从故事开始，而不是空白画布。</h1>
        <p>给出内容与约束，先建立一份可编辑、可复现的场景结构。</p>
      </section>
      <NewProjectForm
        onCreated={created}
        onStoryboardCreated={storyboardCreated}
      />
    </main>
  );
};
