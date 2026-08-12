import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Project } from "@scenesvg/schema";

import { NewProjectForm } from "./new-project-form.js";

const fillScript = (script: string) => {
  fireEvent.change(screen.getByLabelText("脚本内容"), {
    target: { value: script },
  });
};

describe("NewProjectForm", () => {
  it("defaults to 9:16 and 30 seconds", () => {
    render(<NewProjectForm onCreated={vi.fn()} />);
    expect(screen.getByLabelText("画面比例")).toHaveValue("9:16");
    expect(screen.getByLabelText("目标时长")).toHaveValue("30");
  });

  it.each([
    [49, false],
    [50, true],
    [8_000, true],
    [8_001, false],
  ])("validates a %s-character script", async (length, valid) => {
    const onCreated = vi.fn();
    render(<NewProjectForm onCreated={onCreated} />);
    fillScript("清".repeat(length));
    fireEvent.submit(screen.getByRole("form", { name: "新建项目" }));
    if (valid) {
      expect(onCreated).toHaveBeenCalledOnce();
      expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    } else {
      expect(onCreated).not.toHaveBeenCalled();
      expect(await screen.findByRole("alert")).toHaveTextContent(
        "脚本需为 50–8,000 个字符",
      );
    }
  });

  it("submits from the keyboard and creates a valid draft", async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn();
    render(<NewProjectForm onCreated={onCreated} />);
    fillScript("让复杂内容变成清晰、可编辑并且稳定导出的品牌视频。".repeat(3));
    const submit = screen.getByRole("button", { name: "创建项目" });
    submit.focus();
    await user.keyboard("{Enter}");
    expect(onCreated).toHaveBeenCalledOnce();
    const created = onCreated.mock.calls[0]?.[0] as Project | undefined;
    expect(created).toMatchObject({
      fps: 30,
      scenes: [{ purpose: "Hook" }],
    });
    expect(created?.compositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: 1080, height: 1920 }),
      ]),
    );
  });

  it("submits every selected creative constraint", () => {
    const onCreated = vi.fn();
    render(<NewProjectForm onCreated={onCreated} />);
    fillScript(
      "这是一段用于验证所有创作约束都会进入项目生成流程的完整脚本内容。".repeat(
        2,
      ),
    );
    fireEvent.change(screen.getByLabelText("使用场景"), {
      target: { value: "数据报告" },
    });
    fireEvent.change(screen.getByLabelText("画面比例"), {
      target: { value: "16:9" },
    });
    fireEvent.change(screen.getByLabelText("目标时长"), {
      target: { value: "60" },
    });
    fireEvent.change(screen.getByLabelText("旁白方式"), {
      target: { value: "none" },
    });
    fireEvent.change(screen.getByLabelText("视觉风格"), {
      target: { value: "bold" },
    });
    fireEvent.change(screen.getByLabelText("品牌预设"), {
      target: { value: "cobalt" },
    });
    fireEvent.submit(screen.getByRole("form", { name: "新建项目" }));
    const created = onCreated.mock.calls[0]?.[0] as Project | undefined;
    expect(created).toMatchObject({
      brand: { colors: { accent: "#2ED3FFFF" } },
      scenes: [{ durationFrames: 1_800 }],
    });
    expect(created?.compositions).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ width: 1920, height: 1080 }),
      ]),
    );
  });

  it("supports a controlled five-minute project duration", () => {
    const onCreated = vi.fn();
    render(<NewProjectForm onCreated={onCreated} />);
    fillScript("用清晰的章节和逐场景旁白讲完一个较长的品牌故事。".repeat(4));
    fireEvent.change(screen.getByLabelText("目标时长"), {
      target: { value: "300" },
    });
    fireEvent.submit(screen.getByRole("form", { name: "新建项目" }));

    const created = onCreated.mock.calls[0]?.[0] as Project | undefined;
    expect(created?.scenes[0]?.durationFrames).toBe(9_000);
  });

  it("can continue to storyboard review without opening the editor", async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn();
    const onStoryboardCreated = vi.fn();
    render(
      <NewProjectForm
        onCreated={onCreated}
        onStoryboardCreated={onStoryboardCreated}
      />,
    );
    fillScript("先确认六幕叙事结构，再逐幕生成并保留失败重试能力。".repeat(3));

    await user.click(screen.getByRole("button", { name: "生成分镜" }));

    expect(onStoryboardCreated).toHaveBeenCalledOnce();
    expect(onCreated).not.toHaveBeenCalled();
  });

  it("shows a visible validation summary and keeps focusable field labels", async () => {
    const user = userEvent.setup();
    render(<NewProjectForm onCreated={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "创建项目" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("请修正以下内容");
    expect(screen.getByLabelText("脚本内容")).toHaveAccessibleDescription(
      "脚本需为 50–8,000 个字符。",
    );
  });
});
