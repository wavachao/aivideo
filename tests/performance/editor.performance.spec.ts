import { cpus, totalmem } from "node:os";
import { performance } from "node:perf_hooks";

import { evaluateFrame } from "../../packages/timeline/dist/index.js";
import { createMinimalProject } from "../../packages/test-fixtures/dist/index.js";
import { describe, expect, it } from "vitest";

import { writeReleaseReport } from "../release-report.js";

const percentile = (samples: readonly number[], ratio: number) => {
  const sorted = [...samples].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * ratio))];
};

const performanceProject = () => {
  const base = createMinimalProject();
  const sourceScene = base.scenes[0];
  const sourceNode = sourceScene?.nodes[0];
  if (sourceScene === undefined || sourceNode === undefined)
    throw new Error("PERFORMANCE_FIXTURE_INVALID");
  const scenes = Array.from({ length: 20 }, (_, sceneIndex) => ({
    ...sourceScene,
    id: `performance-scene-${String(sceneIndex)}`,
    durationFrames: 90,
    nodes: Array.from({ length: 150 }, (_, nodeIndex) => ({
      ...sourceNode,
      id: `performance-node-${String(sceneIndex)}-${String(nodeIndex)}`,
      props: {
        ...sourceNode.props,
        x: (nodeIndex % 15) * 60,
        y: Math.floor(nodeIndex / 15) * 80,
      },
    })),
  }));
  return {
    ...base,
    scenes,
    compositions: [
      { ...base.compositions[0], sceneIds: scenes.map(({ id }) => id) },
    ],
  };
};

const hardware = () => ({
  platform: process.platform,
  arch: process.arch,
  cpuModel: cpus()[0]?.model ?? "unknown",
  cpuCount: cpus().length,
  memoryBytes: totalmem(),
  node: process.version,
});

describe("editor performance budget", () => {
  it("keeps 150-node playback and 20-scene scrubbing below interaction budgets", async () => {
    const project = performanceProject();
    const composition = project.compositions[0];
    const playbackSamples: number[] = [];
    const sceneSwitchSamples: number[] = [];
    for (let frame = 0; frame < 1_800; frame += 1) {
      const started = performance.now();
      evaluateFrame({ project, compositionId: composition.id, frame });
      playbackSamples.push(performance.now() - started);
    }
    for (let sceneIndex = 0; sceneIndex < 20; sceneIndex += 1) {
      const started = performance.now();
      evaluateFrame({
        project,
        compositionId: composition.id,
        frame: sceneIndex * 90,
      });
      sceneSwitchSamples.push(performance.now() - started);
    }
    const playbackP95Ms = percentile(playbackSamples, 0.95);
    const sceneSwitchP95Ms = percentile(sceneSwitchSamples, 0.95);
    expect(playbackP95Ms).toBeLessThan(100);
    expect(sceneSwitchP95Ms).toBeLessThan(300);
    await writeReleaseReport("editor-performance.json", {
      nodesPerScene: 150,
      scenes: 20,
      playbackFrames: playbackSamples.length,
      playbackP95Ms,
      operationBudgetMs: 100,
      sceneSwitchP95Ms,
      sceneSwitchBudgetMs: 300,
      hardware: hardware(),
    });
  });
});
