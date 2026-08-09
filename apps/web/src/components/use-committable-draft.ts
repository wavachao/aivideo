import {
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type KeyboardEvent,
} from "react";

export type CommitResult<Value> =
  Readonly<{ ok: true; value: Value }> | Readonly<{ ok: false; error: string }>;

interface CommittableDraftInput<Value> {
  readonly source: string;
  readonly parse: (draft: string) => CommitResult<Value>;
  readonly onCommit: (value: Value) => void;
}

export const useCommittableDraft = <Value>({
  source,
  parse,
  onCommit,
}: CommittableDraftInput<Value>) => {
  const [draft, setDraft] = useState(source);
  const [error, setError] = useState("");
  const cancelled = useRef(false);
  const errorId = useId();
  useEffect(() => {
    setDraft(source);
    setError("");
  }, [source]);
  const commit = () => {
    if (draft === source) {
      setError("");
      return;
    }
    const result = parse(draft);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError("");
    onCommit(result.value);
  };
  const onChange = (event: ChangeEvent<HTMLInputElement>) => {
    cancelled.current = false;
    setDraft(event.target.value);
    setError("");
  };
  const onBlur = () => {
    if (!cancelled.current) commit();
    cancelled.current = false;
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      commit();
    }
    if (event.key === "Escape") {
      event.preventDefault();
      cancelled.current = true;
      setDraft(source);
      setError("");
    }
  };
  return { draft, error, errorId, onChange, onBlur, onKeyDown };
};
