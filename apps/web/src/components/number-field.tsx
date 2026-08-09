import {
  useCommittableDraft,
  type CommitResult,
} from "./use-committable-draft.js";

interface NumberFieldProps {
  readonly label: string;
  readonly value: number | "Mixed";
  readonly min?: number | undefined;
  readonly max?: number | undefined;
  readonly step?: number | undefined;
  readonly onCommit: (value: number) => void;
}

const sourceText = (value: number | "Mixed"): string =>
  typeof value === "number" ? String(value) : value;

const rangeMessage = (min: number | undefined, max: number | undefined) => {
  if (min !== undefined && max !== undefined)
    return `请输入 ${String(min)}–${String(max)} 之间的数值。`;
  if (min !== undefined) return `请输入不小于 ${String(min)} 的数值。`;
  if (max !== undefined) return `请输入不大于 ${String(max)} 的数值。`;
  return "请输入有效数值。";
};

const numberParser =
  (min: number | undefined, max: number | undefined) =>
  (draft: string): CommitResult<number> => {
    const parsed = Number(draft);
    const invalid =
      draft.trim() === "" ||
      draft === "Mixed" ||
      !Number.isFinite(parsed) ||
      (min !== undefined && parsed < min) ||
      (max !== undefined && parsed > max);
    return invalid
      ? { ok: false, error: draft === "Mixed" ? "" : rangeMessage(min, max) }
      : { ok: true, value: parsed };
  };

export const NumberField = ({
  label,
  value,
  min,
  max,
  step = 1,
  onCommit,
}: NumberFieldProps) => {
  const state = useCommittableDraft({
    source: sourceText(value),
    parse: numberParser(min, max),
    onCommit,
  });
  return (
    <label className="inspector-field">
      <span>{label}</span>
      <input
        aria-describedby={state.error === "" ? undefined : state.errorId}
        inputMode="decimal"
        value={state.draft}
        step={step}
        onChange={state.onChange}
        onBlur={state.onBlur}
        onKeyDown={state.onKeyDown}
      />
      {state.error === "" ? null : (
        <small id={state.errorId} role="alert">
          {state.error}
        </small>
      )}
    </label>
  );
};
