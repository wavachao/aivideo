interface ConflictDialogProps {
  readonly onReload: () => void;
  readonly onSaveCopy: () => void;
}

export const ConflictDialog = ({
  onReload,
  onSaveCopy,
}: ConflictDialogProps) => (
  <div className="conflict-backdrop">
    <section
      className="conflict-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-conflict-title"
    >
      <p className="eyebrow">SAVE CONFLICT</p>
      <h2 id="save-conflict-title">检测到保存冲突</h2>
      <p>另一页面已经保存了更新。为保护双方修改，我们不会静默覆盖。</p>
      <div>
        <button
          className="button button-ghost"
          type="button"
          onClick={onReload}
        >
          加载远端版本
        </button>
        <button
          className="button button-primary"
          type="button"
          onClick={onSaveCopy}
        >
          另存为副本
        </button>
      </div>
    </section>
  </div>
);
