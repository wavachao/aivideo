import { useCallback, useEffect, useState } from "react";
import { ProjectSchema, type Project } from "@scenesvg/schema";
import { renderStaticSvg } from "@scenesvg/svg-renderer";
import { evaluateFrame } from "@scenesvg/timeline";

import {
  downloadPngFromSvg,
  downloadTextArtifact,
  safeDownloadName,
} from "./download-artifact.js";
import { PreflightResults, type ExportFinding } from "./preflight-results.js";
import {
  RenderProgress,
  type RenderSnapshot,
  useRenderJobPolling,
} from "./render-progress.js";

export type ExportFormat = "mp4" | "webm" | "gif" | "png" | "svg" | "json";

const formats: readonly {
  readonly value: ExportFormat;
  readonly label: string;
}[] = [
  { value: "mp4", label: "MP4" },
  { value: "webm", label: "WebM" },
  { value: "gif", label: "GIF" },
  { value: "png", label: "PNG" },
  { value: "svg", label: "SVG" },
  { value: "json", label: "Project JSON" },
];

export const exportPresetCompatibility = (
  format: ExportFormat,
  transparent: boolean,
): { readonly compatible: boolean; readonly reason?: string } =>
  format === "mp4" && transparent
    ? { compatible: false, reason: "MP4 不支持透明背景" }
    : { compatible: true };

export interface VideoPreset {
  readonly format: "mp4" | "webm" | "gif";
  readonly resolution: 720 | 1080;
  readonly fps: 24 | 25 | 30;
  readonly transparent: boolean;
  readonly frame: number;
}

interface ExportDialogProps {
  readonly project: Project;
  readonly compositionId: string;
  readonly frame: number;
  readonly findings?: readonly ExportFinding[];
  readonly onClose: () => void;
  readonly onQueueVideo: (preset: VideoPreset) => Promise<string>;
  readonly onCancelVideo?: (jobId: string) => Promise<void>;
  readonly loadJob?: (
    jobId: string,
    signal: AbortSignal,
  ) => Promise<RenderSnapshot>;
}

const safeBase = (projectId: string) => {
  const value = projectId
    .replaceAll(/[^A-Za-z0-9_-]+/gu, "-")
    .replaceAll(/^-+|-+$/gu, "")
    .slice(0, 80);
  return value === "" ? "scenesvg-project" : value;
};

const idleLoader = (): Promise<RenderSnapshot> =>
  Promise.resolve({ status: "queued", percent: 0 });

const staticSvg = (project: Project, compositionId: string, frame: number) => {
  const evaluated = evaluateFrame({ project, compositionId, frame });
  return { evaluated, svg: renderStaticSvg(evaluated) };
};

const exportStatic = async (
  format: "png" | "svg" | "json",
  project: Project,
  compositionId: string,
  frame: number,
) => {
  const basename = safeBase(project.id);
  if (format === "json") {
    const parsed = ProjectSchema.parse(project);
    downloadTextArtifact(
      JSON.stringify(parsed, null, 2),
      "application/json",
      `${basename}.json`,
    );
    return;
  }
  const { evaluated, svg } = staticSvg(project, compositionId, frame);
  const filename = `${basename}-frame-${String(frame)}.${format}`;
  if (format === "svg") {
    downloadTextArtifact(svg, "image/svg+xml", filename);
    return;
  }
  await downloadPngFromSvg(svg, evaluated.width, evaluated.height, filename);
};

export const ExportDialog = (props: ExportDialogProps) => {
  const [format, setFormat] = useState<ExportFormat>("mp4");
  const [resolution, setResolution] = useState<720 | 1080>(1080);
  const [fps, setFps] = useState<24 | 25 | 30>(30);
  const [transparent, setTransparent] = useState(false);
  const storageKey = `scenesvg:render-job:${props.project.id}`;
  const [jobId, setJobId] = useState<string | null>(() =>
    localStorage.getItem(storageKey),
  );
  const [localSnapshot, setLocalSnapshot] = useState<RenderSnapshot | null>(
    null,
  );
  const load = useCallback(props.loadJob ?? idleLoader, [props.loadJob]);
  const polledSnapshot = useRenderJobPolling({ jobId, load });
  const snapshot =
    localSnapshot?.status === "cancelled"
      ? localSnapshot
      : (polledSnapshot ?? localSnapshot);
  const compatibility = exportPresetCompatibility(format, transparent);
  useEffect(() => {
    if (
      snapshot !== null &&
      ["succeeded", "failed", "cancelled"].includes(snapshot.status)
    )
      localStorage.removeItem(storageKey);
  }, [snapshot, storageKey]);

  const start = async () => {
    if (!compatibility.compatible) return;
    if (format === "png" || format === "svg" || format === "json") {
      await exportStatic(
        format,
        props.project,
        props.compositionId,
        props.frame,
      );
      return;
    }
    const id = await props.onQueueVideo({
      format,
      resolution,
      fps,
      transparent,
      frame: props.frame,
    });
    localStorage.setItem(storageKey, id);
    setJobId(id);
    setLocalSnapshot({ status: "queued", percent: 0 });
  };

  return (
    <dialog open className="export-dialog" aria-labelledby="export-title">
      <header>
        <div>
          <p className="eyebrow">DELIVER</p>
          <h2 id="export-title">导出项目</h2>
        </div>
        <button type="button" aria-label="关闭导出" onClick={props.onClose}>
          ×
        </button>
      </header>
      <div className="export-settings">
        <label>
          导出格式
          <select
            value={format}
            onChange={(event) => {
              setFormat(event.target.value as ExportFormat);
            }}
          >
            {formats.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          清晰度
          <select
            value={resolution}
            onChange={(event) => {
              setResolution(Number(event.target.value) as 720 | 1080);
            }}
          >
            <option value={720}>720p</option>
            <option value={1080}>1080p</option>
          </select>
        </label>
        <label>
          帧率
          <select
            value={fps}
            onChange={(event) => {
              setFps(Number(event.target.value) as 24 | 25 | 30);
            }}
          >
            <option value={24}>24 fps</option>
            <option value={25}>25 fps</option>
            <option value={30}>30 fps</option>
          </select>
        </label>
        <label className="export-check">
          <input
            type="checkbox"
            checked={transparent}
            onChange={(event) => {
              setTransparent(event.target.checked);
            }}
          />
          透明背景
        </label>
      </div>
      {format === "gif" ? (
        <p role="alert">GIF 最长 15 秒，将限制尺寸和帧率并显示文件大小预估。</p>
      ) : null}
      {!compatibility.compatible ? (
        <p role="alert">{compatibility.reason}</p>
      ) : null}
      <p className="export-estimate">
        预计文件大小会根据场景复杂度、时长和音频动态计算。
      </p>
      <PreflightResults findings={props.findings ?? []} />
      {snapshot === null ? (
        <button
          className="button button-primary"
          type="button"
          disabled={!compatibility.compatible}
          onClick={() => void start()}
        >
          开始导出
        </button>
      ) : (
        <RenderProgress
          {...snapshot}
          onCancel={() => {
            if (jobId !== null) void props.onCancelVideo?.(jobId);
            setLocalSnapshot({
              status: "cancelled",
              percent: snapshot.percent,
            });
          }}
          onRetry={() => {
            localStorage.removeItem(storageKey);
            setJobId(null);
            setLocalSnapshot(null);
          }}
        />
      )}
      {snapshot?.status === "succeeded" &&
      snapshot.artifactUrl !== undefined &&
      snapshot.filename !== undefined ? (
        <a
          className="button button-primary"
          href={snapshot.artifactUrl}
          download={safeDownloadName(snapshot.filename)}
        >
          下载文件
        </a>
      ) : null}
    </dialog>
  );
};
