import type { Project } from "@scenesvg/schema";

export interface EditorCommand {
  readonly label: string;
  apply(project: Project): Project;
  invert(before: Project): EditorCommand;
}

interface HistoryEntry {
  readonly before: Project;
  readonly after: Project;
}

export class BatchCommand implements EditorCommand {
  constructor(
    readonly label: string,
    readonly commands: readonly EditorCommand[],
  ) {}

  apply(project: Project): Project {
    return this.commands.reduce(
      (current, command) => command.apply(current),
      project,
    );
  }

  invert(before: Project): EditorCommand {
    let current = before;
    const inverse: EditorCommand[] = [];
    for (const command of this.commands) {
      inverse.unshift(command.invert(current));
      current = command.apply(current);
    }
    return new BatchCommand(`Undo ${this.label}`, inverse);
  }
}

export class CommandHistory {
  readonly #past: HistoryEntry[] = [];
  readonly #future: HistoryEntry[] = [];

  get canUndo(): boolean {
    return this.#past.length > 0;
  }

  get canRedo(): boolean {
    return this.#future.length > 0;
  }

  execute(project: Project, command: EditorCommand): Project {
    const after = command.apply(project);
    this.#past.push({ before: project, after });
    this.#future.length = 0;
    return after;
  }

  undo(current: Project): Project {
    const entry = this.#past.pop();
    if (entry === undefined) return current;
    this.#future.push(entry);
    return entry.before;
  }

  redo(current: Project): Project {
    const entry = this.#future.pop();
    if (entry === undefined) return current;
    this.#past.push(entry);
    return entry.after;
  }
}
