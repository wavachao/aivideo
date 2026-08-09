import {
  useCommittableDraft,
  type CommitResult,
} from "./use-committable-draft.js";

interface ColorFieldProps {
  readonly label: string;
  readonly value: string;
  readonly onCommit: (value: string) => void;
}

const parseColor = (draft: string): CommitResult<string> =>
  /^#[0-9a-f]{8}$/iu.test(draft)
    ? { ok: true, value: draft.toUpperCase() }
    : {
        ok: false,
        error: draft === "Mixed" ? "" : "颜色格式应为 #RRGGBBAA。",
      };

export const ColorField = ({ label, value, onCommit }: ColorFieldProps) => {
  const state = useCommittableDraft({
    source: value,
    parse: parseColor,
    onCommit,
  });
  const swatch = /^#[0-9a-f]{8}$/iu.test(state.draft)
    ? state.draft
    : "transparent";
  return (
    <label className="inspector-field color-field">
      <span>{label}</span>
      <span className="color-control">
        <i aria-hidden="true" style={{ background: swatch }} />
        <input
          aria-describedby={state.error === "" ? undefined : state.errorId}
          value={state.draft}
          onChange={state.onChange}
          onBlur={state.onBlur}
          onKeyDown={state.onKeyDown}
        />
      </span>
      {state.error === "" ? null : (
        <small id={state.errorId} role="alert">
          {state.error}
        </small>
      )}
    </label>
  );
};
