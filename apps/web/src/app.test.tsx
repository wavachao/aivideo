import { fireEvent, render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { App } from "./app.js";

const LocationProbe = () => {
  const location = useLocation();
  return <output aria-label="current path">{location.pathname}</output>;
};

describe("App routes", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("does not navigate away from an invalid new-project form", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/projects/new"]}>
        <App />
        <LocationProbe />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "创建项目" }));
    expect(screen.getByLabelText("current path")).toHaveTextContent(
      "/projects/new",
    );
    expect(await screen.findByRole("alert")).toBeVisible();
  });

  it("renders a useful not-found route", () => {
    render(
      <MemoryRouter initialEntries={["/not-found"]}>
        <App />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { name: "页面不存在" })).toBeVisible();
  });

  it("creates, stores, and opens a local project", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/projects/new"]}>
        <App />
        <LocationProbe />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("脚本内容"), {
      target: {
        value: "将一段完整内容变成可编辑动态图形，并保留每个设计决策。".repeat(
          2,
        ),
      },
    });
    await user.click(screen.getByRole("button", { name: "创建项目" }));
    expect(screen.getByLabelText("current path")).toHaveTextContent(
      /\/editor$/,
    );
    expect(screen.getByRole("navigation", { name: "场景列表" })).toBeVisible();
    expect(localStorage.length).toBe(1);
  });

  it("creates six reviewable scenes and enters the editor after generation", async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter initialEntries={["/projects/new"]}>
        <App />
        <LocationProbe />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("脚本内容"), {
      target: {
        value: "结构化分镜先确认叙事，再逐场景生成可编辑画面。".repeat(4),
      },
    });

    await user.click(screen.getByRole("button", { name: "生成分镜" }));

    expect(screen.getByLabelText("current path")).toHaveTextContent(
      /\/storyboard$/u,
    );
    expect(screen.getAllByRole("article")).toHaveLength(6);
    expect(localStorage.length).toBe(2);
    await user.click(screen.getByRole("button", { name: "确认并生成场景" }));
    expect(await screen.findAllByText("已就绪")).toHaveLength(6);
    await user.click(screen.getByRole("button", { name: "进入编辑器" }));
    expect(screen.getByLabelText("current path")).toHaveTextContent(
      /\/editor$/u,
    );
  });

  it.each(["not-json", JSON.stringify({ schemaVersion: 1 })])(
    "recovers from an unavailable stored project",
    (stored) => {
      localStorage.setItem("scenesvg:project:missing", stored);
      render(
        <MemoryRouter initialEntries={["/projects/missing/editor"]}>
          <App />
        </MemoryRouter>,
      );
      expect(
        screen.getByRole("heading", { name: "找不到这个本地项目" }),
      ).toBeVisible();
    },
  );

  it("recovers from an unavailable stored storyboard", () => {
    render(
      <MemoryRouter initialEntries={["/projects/missing/storyboard"]}>
        <App />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "找不到这份本地分镜" }),
    ).toBeVisible();
  });

  it("renders the home call to action", () => {
    render(
      <MemoryRouter initialEntries={["/"]}>
        <App />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("link", { name: /创建第一个项目/u }),
    ).toHaveAttribute("href", "/projects/new");
  });
});
