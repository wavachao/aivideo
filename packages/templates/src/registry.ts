import { hookTitleTemplate } from "./templates/hook-title.js";
import { kpiTemplate } from "./templates/kpi.js";
import { threePointListTemplate } from "./templates/three-point-list.js";
import { TemplateError, type SceneTemplate } from "./types.js";

export class SceneTemplateRegistry {
  readonly #templates = new Map<string, SceneTemplate>();

  constructor(initial: readonly SceneTemplate[] = []) {
    initial.forEach((template) => {
      this.register(template);
    });
  }

  register(template: SceneTemplate): void {
    if (this.#templates.has(template.id)) {
      throw new TemplateError("TEMPLATE_DUPLICATE");
    }
    this.#templates.set(template.id, template);
  }

  get(id: string): SceneTemplate {
    const template = this.#templates.get(id);
    if (template === undefined) {
      throw new TemplateError("TEMPLATE_NOT_FOUND");
    }
    return template;
  }
}

export const templateIds = ["hook-title", "kpi", "three-point-list"] as const;

const registry = new SceneTemplateRegistry([
  hookTitleTemplate,
  kpiTemplate,
  threePointListTemplate,
]);

export const getTemplate = (id: string): SceneTemplate => registry.get(id);
