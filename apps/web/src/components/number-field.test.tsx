import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { NumberField } from "./number-field.js";

describe("NumberField", () => {
  it("commits valid numbers on Enter and blur", async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(
      <NumberField
        label="X"
        value={12}
        min={0}
        max={100}
        onCommit={onCommit}
      />,
    );
    const input = screen.getByLabelText("X");
    await user.clear(input);
    await user.type(input, "42{Enter}");
    expect(onCommit).toHaveBeenLastCalledWith(42);
    await user.clear(input);
    await user.type(input, "24");
    await user.tab();
    expect(onCommit).toHaveBeenLastCalledWith(24);
  });

  it("keeps invalid intermediate text local and Escape restores the source value", async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(
      <NumberField
        label="不透明度"
        value={0.5}
        min={0}
        max={1}
        onCommit={onCommit}
      />,
    );
    const input = screen.getByLabelText("不透明度");
    await user.clear(input);
    await user.type(input, "2{Enter}");
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("0–1");
    expect(input).toHaveFocus();
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("0.5");
  });

  it("displays Mixed without committing it", () => {
    render(<NumberField label="X" value="Mixed" onCommit={vi.fn()} />);
    expect(screen.getByLabelText("X")).toHaveValue("Mixed");
  });

  it.each([
    ["最小值", { min: 1 }, "0", "不小于 1"],
    ["最大值", { max: 1 }, "2", "不大于 1"],
    ["数值", {}, "not-a-number", "有效数值"],
  ] as const)(
    "reports the %s constraint",
    async (label, bounds, draft, message) => {
      const user = userEvent.setup();
      render(
        <NumberField
          label={label}
          value={0.5}
          {...bounds}
          onCommit={vi.fn()}
        />,
      );
      const input = screen.getByLabelText(label);
      await user.clear(input);
      await user.type(input, `${draft}{Enter}`);
      expect(screen.getByRole("alert")).toHaveTextContent(message);
    },
  );
});
