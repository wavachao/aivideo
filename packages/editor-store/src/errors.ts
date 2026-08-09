export type EditorStoreErrorCode =
  | "NODE_NOT_FOUND"
  | "NODE_LOCKED"
  | "NODE_ID_CONFLICT"
  | "ANIMATION_NOT_FOUND"
  | "SCENE_NOT_FOUND"
  | "SCENE_ORDER_INVALID"
  | "SCENE_DURATION_INVALID";

export class EditorStoreError extends Error {
  readonly code: EditorStoreErrorCode;

  constructor(code: EditorStoreErrorCode) {
    super(`[${code}] Editor command could not be applied.`);
    this.name = "EditorStoreError";
    this.code = code;
  }
}
