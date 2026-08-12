import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { RenderProgress } from "./render-progress.js";

describe("RenderProgress", () => {
  it("shows progress, cancellation, retry, and quota rollback guidance", async () => {
    const user = userEvent.setup();
    const cancel = vi.fn();
    const retry = vi.fn();
    const { rerender } = render(
      <RenderProgress
        status="rendering"
        percent={40}
        onCancel={cancel}
        onRetry={retry}
      />,
    );
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "40");
    await user.click(screen.getByRole("button", { name: "取消导出" }));
    expect(cancel).toHaveBeenCalledOnce();

    rerender(
      <RenderProgress
        status="failed"
        percent={40}
        errorCode="ENCODE_FAILED"
        onCancel={cancel}
        onRetry={retry}
      />,
    );
    expect(screen.getByText(/额度已自动退回/u)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "重试" }));
    expect(retry).toHaveBeenCalledOnce();
  });
});
