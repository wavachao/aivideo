import { render, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { ColorField } from "./color-field.js";

describe("ColorField", () => {
  it("accepts RGBA hex and rejects invalid text without losing focus", async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ColorField label="填充" value="#112233FF" onCommit={onCommit} />);
    const input = screen.getByLabelText("填充");
    await user.clear(input);
    await user.type(input, "red{Enter}");
    expect(onCommit).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("#RRGGBBAA");
    expect(input).toHaveFocus();
    await user.clear(input);
    await user.type(input, "#AABBCC80{Enter}");
    expect(onCommit).toHaveBeenCalledWith("#AABBCC80");
  });

  it("restores on Escape and commits valid text on blur", async () => {
    const user = userEvent.setup();
    const onCommit = vi.fn();
    render(<ColorField label="描边" value="#112233FF" onCommit={onCommit} />);
    const input = screen.getByLabelText("描边");
    await user.clear(input);
    await user.type(input, "bad{Escape}");
    expect(input).toHaveValue("#112233FF");
    await user.clear(input);
    await user.type(input, "#abcdef80");
    await user.tab();
    expect(onCommit).toHaveBeenCalledWith("#ABCDEF80");
  });
});
