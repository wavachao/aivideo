import { hookTitleTemplate } from "./templates/hook-title.js";
import { iconGridTemplate } from "./templates/icon-grid.js";
import { kpiTemplate } from "./templates/kpi.js";
import { lineChartTemplate } from "./templates/line-chart.js";
import { processTemplate } from "./templates/process.js";
import { quoteTemplate } from "./templates/quote.js";
import { threePointListTemplate } from "./templates/three-point-list.js";
import { timelineTemplate } from "./templates/timeline.js";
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

export const templateIds = [
  "hook-title",
  "kpi",
  "three-point-list",
  "comparison",
  "timeline",
  "process",
  "quote",
  "bar-chart",
  "line-chart",
  "donut-chart",
  "icon-grid",
  "cta",
] as const;

const registry = new SceneTemplateRegistry([
  hookTitleTemplate,
  kpiTemplate,
  threePointListTemplate,
  comparisonTemplate,
  timelineTemplate,
  processTemplate,
  quoteTemplate,
  barChartTemplate,
  lineChartTemplate,
  donutChartTemplate,
  iconGridTemplate,
  ctaTemplate,
]);

export const getTemplate = (id: string): SceneTemplate => registry.get(id);
import { barChartTemplate } from "./templates/bar-chart.js";
import { comparisonTemplate } from "./templates/comparison.js";
import { ctaTemplate } from "./templates/cta.js";
import { donutChartTemplate } from "./templates/donut-chart.js";
