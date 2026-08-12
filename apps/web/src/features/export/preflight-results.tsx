export interface ExportFinding {
  readonly code: string;
  readonly targetId?: string;
  readonly detail: string;
}

interface PreflightResultsProps {
  readonly findings: readonly ExportFinding[];
}

const resourceCodes = new Set([
  "MISSING_FONT",
  "MISSING_ASSET",
  "MISSING_AUDIO",
]);

const FindingList = ({ findings }: PreflightResultsProps) => (
  <ul>
    {findings.map((finding, index) => (
      <li key={`${finding.code}-${finding.targetId ?? String(index)}`}>
        <span>{finding.detail}</span>
        {finding.code === "MISSING_FONT" ? <a href="#fonts">修复字体</a> : null}
        {finding.code === "MISSING_ASSET" ? (
          <a href="#assets">修复素材</a>
        ) : null}
      </li>
    ))}
  </ul>
);

export const PreflightResults = ({ findings }: PreflightResultsProps) => {
  const resources = findings.filter(({ code }) => resourceCodes.has(code));
  const layout = findings.filter(({ code }) => !resourceCodes.has(code));
  if (findings.length === 0) return <p className="export-ok">导出前检查通过</p>;
  return (
    <section className="preflight-results" aria-label="导出前检查">
      {resources.length > 0 ? (
        <div>
          <h3>资源问题</h3>
          <FindingList findings={resources} />
        </div>
      ) : null}
      {layout.length > 0 ? (
        <div>
          <h3>布局问题</h3>
          <FindingList findings={layout} />
        </div>
      ) : null}
    </section>
  );
};
