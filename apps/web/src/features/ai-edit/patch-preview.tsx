export interface LocalPatchChange {
  readonly targetId: string;
  readonly property: "animations";
  readonly summary: string;
}

interface PatchPreviewProps {
  readonly changes: readonly LocalPatchChange[];
  readonly acceptedIds: ReadonlySet<string>;
  readonly onToggle: (targetId: string) => void;
  readonly onAcceptAll: () => void;
  readonly onAccept: () => void;
  readonly onReject: () => void;
}

export const PatchPreview = ({
  changes,
  acceptedIds,
  onToggle,
  onAcceptAll,
  onAccept,
  onReject,
}: PatchPreviewProps) => (
  <section className="ai-patch-preview" aria-label="AI 修改预览">
    <header>
      <strong>修改预览</strong>
      <span>{changes.length} 项受限修改</span>
    </header>
    <ul>
      {changes.map((change) => (
        <li key={change.targetId}>
          <label>
            <input
              type="checkbox"
              checked={acceptedIds.has(change.targetId)}
              aria-label={`接受 ${change.targetId} 的 ${change.property} 修改`}
              onChange={() => {
                onToggle(change.targetId);
              }}
            />
            <span>{change.summary}</span>
          </label>
        </li>
      ))}
    </ul>
    <div className="ai-preview-actions">
      <button type="button" onClick={onReject}>
        拒绝全部修改
      </button>
      <button type="button" onClick={onAcceptAll}>
        接受全部修改
      </button>
      <button
        type="button"
        disabled={acceptedIds.size === 0}
        onClick={onAccept}
      >
        接受所选修改
      </button>
    </div>
  </section>
);
