import { storyPlanProviderFixture } from "@scenesvg/test-fixtures";
import { render, screen, within } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Storyboard } from "./storyboard.js";

const plan = () => structuredClone(storyPlanProviderFixture);

describe("Storyboard", () => {
  it("reorders, splits, merges, locks, and rewrites story cards", async () => {
    const user = userEvent.setup();
    render(
      <Storyboard
        initialPlan={plan()}
        generateScene={() => Promise.resolve({ status: "ready" })}
        onEnterEditor={() => undefined}
      />,
    );

    await user.click(
      screen.getByRole("button", { name: "上移：One source of truth" }),
    );
    expect(screen.getAllByRole("article")[0]).toHaveTextContent(
      "One source of truth",
    );

    await user.click(screen.getByRole("button", { name: "拆分：scene-proof" }));
    expect(screen.getAllByRole("article")).toHaveLength(3);
    await user.click(
      screen.getByRole("button", { name: "与下一幕合并：scene-proof" }),
    );
    expect(screen.getAllByRole("article")).toHaveLength(2);

    await user.click(screen.getByRole("button", { name: "锁定：scene-hook" }));
    expect(screen.getByLabelText("场景文案：scene-hook")).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "解锁：scene-hook" }));
    const field = screen.getByLabelText("场景文案：scene-hook");
    await user.clear(field);
    await user.type(field, "Rewritten hook");
    expect(field).toHaveValue("Rewritten hook");
  });

  it("warns when edited scene durations miss the target", async () => {
    const user = userEvent.setup();
    render(
      <Storyboard
        initialPlan={plan()}
        generateScene={() => Promise.resolve({ status: "ready" })}
        onEnterEditor={() => undefined}
      />,
    );

    await user.clear(screen.getByLabelText("时长（帧）：scene-hook"));
    await user.type(screen.getByLabelText("时长（帧）：scene-hook"), "600");

    expect(screen.getByRole("alert")).toHaveTextContent("超出目标时长");
  });

  it("keeps completed scenes when one fails and retries only that card", async () => {
    const user = userEvent.setup();
    const attempts = new Map<string, number>();
    const generateScene = vi.fn((scene: { readonly id: string }) => {
      const count = (attempts.get(scene.id) ?? 0) + 1;
      attempts.set(scene.id, count);
      if (scene.id === "scene-proof" && count === 1)
        return Promise.resolve({
          status: "failed" as const,
          reason: "AI_OUTPUT_INVALID",
        });
      return Promise.resolve({ status: "ready" as const });
    });
    const onEnterEditor = vi.fn();
    render(
      <Storyboard
        initialPlan={plan()}
        generateScene={generateScene}
        onEnterEditor={onEnterEditor}
      />,
    );

    await user.click(screen.getByRole("button", { name: "确认并生成场景" }));

    expect(await screen.findByText("已就绪")).toBeInTheDocument();
    const failed = await screen.findByTestId("story-card-scene-proof");
    expect(within(failed).getByText("生成失败")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "进入编辑器" })).toBeEnabled();

    await user.click(within(failed).getByRole("button", { name: "重试" }));
    expect(await within(failed).findByText("已就绪")).toBeInTheDocument();
    expect(generateScene).toHaveBeenCalledTimes(3);
    await user.click(screen.getByRole("button", { name: "进入编辑器" }));
    expect(onEnterEditor).toHaveBeenCalledOnce();
  });
});
