import { PgBoss } from "pg-boss";
import { describe, expect, it, vi } from "vitest";

import { createRenderQueue } from "./render-queue.js";

describe("render queue", () => {
  it("publishes an idempotent job with exactly two automatic retries", async () => {
    const send = vi.fn(() => Promise.resolve("boss-job-1"));
    const queue = createRenderQueue({ send });

    await expect(queue.enqueue("render-1")).resolves.toBeUndefined();
    expect(send).toHaveBeenCalledWith(
      "render-job",
      { renderJobId: "render-1" },
      expect.objectContaining({ retryLimit: 2, singletonKey: "render-1" }),
    );
  });

  it("treats a singleton collision as an idempotent delivery", async () => {
    const queue = createRenderQueue({
      send: vi.fn(() => Promise.resolve(null)),
    });
    await expect(queue.enqueue("render-1")).resolves.toBeUndefined();
  });

  it("fails closed when pg-boss throws", async () => {
    const queue = createRenderQueue({
      send: vi.fn(() => Promise.reject(new Error("database unavailable"))),
    });
    await expect(queue.enqueue("render-1")).rejects.toMatchObject({
      code: "RENDER_QUEUE_REJECTED",
    });
  });

  it("persists a render message in PostgreSQL through pg-boss", async () => {
    const boss = await new PgBoss(
      process.env["TEST_DATABASE_URL"] ??
        "postgresql://scenesvg@127.0.0.1:55432/scenesvg_test",
    ).start();
    try {
      await boss.createQueue("render-job");
      await boss.deleteAllJobs("render-job");
      await createRenderQueue(boss).enqueue("render-persisted");
      const jobs = await boss.findJobs<{ renderJobId: string }>("render-job", {
        key: "render-persisted",
      });
      expect(jobs).toHaveLength(1);
      expect(jobs[0]?.data).toEqual({ renderJobId: "render-persisted" });
      expect(jobs[0]?.retryLimit).toBe(2);
      expect(jobs[0]?.singletonKey).toBe("render-persisted");
    } finally {
      await boss.stop({ graceful: true });
    }
  });
});
