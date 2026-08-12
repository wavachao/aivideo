import { useEffect, useState } from "react";

export type RenderStatus =
  | "queued"
  | "rendering"
  | "encoding"
  | "uploading"
  | "succeeded"
  | "failed"
  | "cancelled";

export interface RenderSnapshot {
  readonly status: RenderStatus;
  readonly percent: number;
  readonly errorCode?: string;
  readonly artifactUrl?: string;
  readonly filename?: string;
}

interface RenderProgressProps extends RenderSnapshot {
  readonly onCancel: () => void;
  readonly onRetry: () => void;
}

const labels: Readonly<Record<RenderStatus, string>> = {
  queued: "正在排队",
  rendering: "正在渲染画面",
  encoding: "正在编码",
  uploading: "正在上传",
  succeeded: "导出完成",
  failed: "导出失败",
  cancelled: "已取消",
};

export const RenderProgress = (props: RenderProgressProps) => (
  <section className="render-progress" aria-live="polite">
    <strong>{labels[props.status]}</strong>
    <progress max={100} value={props.percent} />
    {props.status === "failed" ? (
      <p>
        错误码：{props.errorCode ?? "RENDER_FAILED"}。失败任务的额度已自动退回。
      </p>
    ) : null}
    {props.status === "failed" || props.status === "cancelled" ? (
      <button type="button" onClick={props.onRetry}>
        重试
      </button>
    ) : null}
    {!["succeeded", "failed", "cancelled"].includes(props.status) ? (
      <button type="button" onClick={props.onCancel}>
        取消导出
      </button>
    ) : null}
  </section>
);

interface PollRenderInput {
  readonly jobId: string | null;
  readonly load: (
    jobId: string,
    signal: AbortSignal,
  ) => Promise<RenderSnapshot>;
}

export const useRenderJobPolling = ({ jobId, load }: PollRenderInput) => {
  const [result, setResult] = useState<{
    readonly jobId: string;
    readonly snapshot: RenderSnapshot;
  } | null>(null);
  useEffect(() => {
    if (jobId === null) return undefined;
    const controller = new AbortController();
    let timeout: ReturnType<typeof setTimeout> | undefined;
    let delay = 500;
    const poll = async () => {
      const next = await load(jobId, controller.signal);
      if (controller.signal.aborted) return;
      setResult({ jobId, snapshot: next });
      if (["succeeded", "failed", "cancelled"].includes(next.status)) return;
      timeout = setTimeout(() => void poll(), delay);
      delay = Math.min(delay * 2, 5_000);
    };
    void poll();
    return () => {
      controller.abort();
      if (timeout !== undefined) clearTimeout(timeout);
    };
  }, [jobId, load]);
  return result?.jobId === jobId ? result.snapshot : null;
};
