import type { SceneGenerationStatus } from "./storyboard.js";

interface GenerationProgressProps {
  readonly statuses: Readonly<Record<string, SceneGenerationStatus>>;
  readonly total: number;
}

export const GenerationProgress = ({
  statuses,
  total,
}: GenerationProgressProps) => {
  const values = Object.values(statuses);
  const ready = values.filter((status) => status === "ready").length;
  const failed = values.filter((status) => status === "failed").length;
  return (
    <section className="generation-progress" aria-label="场景生成进度">
      <div>
        <span>已就绪 {ready}</span>
        <span>失败 {failed}</span>
        <span>共 {total}</span>
      </div>
      <progress value={ready + failed} max={total}>
        {ready + failed} / {total}
      </progress>
    </section>
  );
};
