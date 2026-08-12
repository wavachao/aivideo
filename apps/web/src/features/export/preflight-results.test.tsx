import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PreflightResults } from "./preflight-results.js";

describe("PreflightResults", () => {
  it("groups findings and exposes actionable font and asset links", () => {
    render(
      <PreflightResults
        findings={[
          { code: "MISSING_FONT", targetId: "Inter", detail: "缺少字体" },
          { code: "MISSING_ASSET", targetId: "asset-1", detail: "缺少素材" },
          { code: "TEXT_OVERFLOW", targetId: "title-1", detail: "文本溢出" },
        ]}
      />,
    );
    expect(screen.getByRole("heading", { name: "资源问题" })).toBeVisible();
    expect(screen.getByRole("heading", { name: "布局问题" })).toBeVisible();
    expect(screen.getByRole("link", { name: "修复字体" })).toHaveAttribute(
      "href",
      "#fonts",
    );
    expect(screen.getByRole("link", { name: "修复素材" })).toHaveAttribute(
      "href",
      "#assets",
    );
  });
});
