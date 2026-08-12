import type { SendOptions } from "pg-boss";

interface BossSender {
  send(
    name: string,
    data: object,
    options: SendOptions,
  ): Promise<string | null>;
}

export class RenderQueueError extends Error {
  readonly code = "RENDER_QUEUE_REJECTED" as const;

  constructor() {
    super("RENDER_QUEUE_REJECTED");
    this.name = "RenderQueueError";
  }
}

export interface RenderQueue {
  enqueue(renderJobId: string): Promise<void>;
}

export const createRenderQueue = (boss: BossSender) => ({
  enqueue: async (renderJobId: string): Promise<void> => {
    try {
      await boss.send(
        "render-job",
        { renderJobId },
        {
          retryLimit: 2,
          retryDelay: 1,
          retryBackoff: true,
          singletonKey: renderJobId,
        },
      );
    } catch {
      throw new RenderQueueError();
    }
  },
});
