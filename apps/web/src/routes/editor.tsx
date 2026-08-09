import { ProjectSchema, type Project, type Scene } from "@scenesvg/schema";
import { Link, useParams } from "react-router-dom";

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

interface EditorHeaderProps {
  readonly project: Project;
  readonly dimensions: string;
}

const EditorHeader = ({ project, dimensions }: EditorHeaderProps) => (
  <header className="editor-header">
    <Link className="brand-mark compact" to="/" aria-label="SceneSVG 首页">
      <span aria-hidden="true">S</span>
    </Link>
    <div>
      <h1>{project.title}</h1>
      <p>已保存在此设备 · {dimensions}</p>
    </div>
    <button className="button button-ghost" type="button">
      导出
    </button>
  </header>
);

const SceneRail = ({ scene }: { readonly scene: Scene }) => (
  <nav className="scene-rail" aria-label="场景列表">
    <div className="panel-heading">
      <span>场景</span>
      <button type="button" aria-label="添加场景">
        ＋
      </button>
    </div>
    <button className="scene-card active" type="button">
      <span>01</span>
      <strong>{scene.purpose}</strong>
      <small>{scene.durationFrames / 30} 秒</small>
    </button>
  </nav>
);

interface CanvasProps {
  readonly title: string;
  readonly width: number;
  readonly height: number;
}

const CanvasPlaceholder = ({ title, width, height }: CanvasProps) => (
  <main className="canvas-workspace" aria-label="画布">
    <div className="canvas-toolbar">
      <span>适合画布</span>
      <span>32%</span>
    </div>
    <div
      className="canvas-preview"
      style={{ aspectRatio: `${String(width)} / ${String(height)}` }}
    >
      <span className="canvas-accent" />
      <p>{title}</p>
    </div>
  </main>
);

const InspectorPlaceholder = ({
  scene,
  fps,
}: {
  readonly scene: Scene;
  readonly fps: number;
}) => (
  <aside className="inspector" aria-label="属性检查器">
    <div className="panel-heading">
      <span>属性</span>
      <span>场景</span>
    </div>
    <dl>
      <div>
        <dt>模板</dt>
        <dd>{scene.templateId}</dd>
      </div>
      <div>
        <dt>用途</dt>
        <dd>{scene.purpose}</dd>
      </div>
      <div>
        <dt>图层</dt>
        <dd>{scene.nodes.length}</dd>
      </div>
      <div>
        <dt>帧率</dt>
        <dd>{fps} fps</dd>
      </div>
    </dl>
  </aside>
);

const TimelinePlaceholder = ({
  durationFrames,
}: {
  readonly durationFrames: number;
}) => (
  <section className="timeline-placeholder" aria-label="时间轴">
    <div className="timeline-controls">
      <button type="button" aria-label="播放">
        ▶
      </button>
      <strong>00:00</strong>
      <span>/ 00:{String(durationFrames / 30).padStart(2, "0")}</span>
    </div>
    <div className="timeline-track">
      <span>Hook · Title reveal</span>
    </div>
  </section>
);

export const EditorRoute = () => {
  const { projectId } = useParams();
  const project = readProject(projectId);
  if (project === undefined) return <MissingProject />;
  const scene = project.scenes[0];
  const composition = project.compositions[0];
  if (scene === undefined || composition === undefined)
    return <MissingProject />;
  return (
    <div className="editor-shell">
      <EditorHeader
        project={project}
        dimensions={`${String(composition.width)} × ${String(composition.height)}`}
      />
      <SceneRail scene={scene} />
      <CanvasPlaceholder
        title={project.title}
        width={composition.width}
        height={composition.height}
      />
      <InspectorPlaceholder scene={scene} fps={project.fps} />
      <TimelinePlaceholder durationFrames={scene.durationFrames} />
    </div>
  );
};
