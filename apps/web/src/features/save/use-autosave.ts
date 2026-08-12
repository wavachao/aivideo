import type { Project } from "@scenesvg/schema";
import { useEffect, useRef, useState } from "react";

export class AutosaveConflictError extends Error {
  readonly code = "PROJECT_REVISION_CONFLICT" as const;

  constructor(readonly remote: Project) {
    super("PROJECT_REVISION_CONFLICT");
    this.name = "AutosaveConflictError";
  }
}

export type AutosaveStatus =
  "idle" | "pending" | "saving" | "saved" | "conflict" | "failed";

interface AutosaveInput {
  readonly project: Project;
  readonly commandRevision: number;
  readonly save: (
    project: Project,
    baseRevision: number,
  ) => Promise<{ readonly revision: number }>;
  readonly reloadRemote?: (remote: Project) => void;
  readonly saveCopy?: (project: Project) => void;
  readonly delayMs?: number;
}

export const useAutosave = ({
  project,
  commandRevision,
  save,
  reloadRemote,
  saveCopy,
  delayMs = 1_600,
}: AutosaveInput) => {
  const baseRevision = useRef(project.revision);
  const latestProject = useRef(project);
  const latestSave = useRef(save);
  const [status, setStatus] = useState<AutosaveStatus>("idle");
  const [remote, setRemote] = useState<Project | undefined>(undefined);

  latestProject.current = project;
  latestSave.current = save;

  useEffect(() => {
    if (commandRevision === 0) return;
    setStatus("pending");
    const timeout = window.setTimeout(() => {
      setStatus("saving");
      void latestSave
        .current(latestProject.current, baseRevision.current)
        .then(({ revision }) => {
          baseRevision.current = revision;
          setStatus("saved");
        })
        .catch((error: unknown) => {
          if (error instanceof AutosaveConflictError) {
            setRemote(error.remote);
            setStatus("conflict");
          } else setStatus("failed");
        });
    }, delayMs);
    return () => {
      window.clearTimeout(timeout);
    };
  }, [commandRevision, delayMs]);

  return {
    status,
    remote,
    reloadRemote: () => {
      if (remote !== undefined) {
        reloadRemote?.(remote);
        setRemote(undefined);
        setStatus("idle");
      }
    },
    saveCopy: () => {
      saveCopy?.(project);
      setRemote(undefined);
      setStatus("saved");
    },
  };
};
