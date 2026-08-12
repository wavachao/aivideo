import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ConflictDialog } from "./conflict-dialog.js";

describe("ConflictDialog", () => {
  it("offers reload remote or save a copy", async () => {
    const user = userEvent.setup();
    const onReload = vi.fn();
    const onSaveCopy = vi.fn();
    render(<ConflictDialog onReload={onReload} onSaveCopy={onSaveCopy} />);

    expect(screen.getByRole("dialog")).toHaveTextContent("保存冲突");
    await user.click(screen.getByRole("button", { name: "加载远端版本" }));
    await user.click(screen.getByRole("button", { name: "另存为副本" }));
    expect(onReload).toHaveBeenCalledOnce();
    expect(onSaveCopy).toHaveBeenCalledOnce();
  });
});
