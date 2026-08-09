export interface LayoutRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

export type LayoutKind = "portrait" | "landscape" | "square";

export class LayoutError extends Error {
  readonly code = "INVALID_LAYOUT_ARGUMENT";

  constructor() {
    super(
      "[INVALID_LAYOUT_ARGUMENT] Layout values must form a positive region.",
    );
    this.name = "LayoutError";
  }
}

const assertPositive = (...values: readonly number[]) => {
  if (values.some((value) => !Number.isFinite(value) || value <= 0)) {
    throw new LayoutError();
  }
};

export const layoutKind = ({
  width,
  height,
}: {
  width: number;
  height: number;
}): LayoutKind => {
  assertPositive(width, height);
  const ratio = width / height;
  return ratio < 0.8 ? "portrait" : ratio > 1.2 ? "landscape" : "square";
};

export const safeRect = (composition: {
  width: number;
  height: number;
}): LayoutRect => {
  const kind = layoutKind(composition);
  const [horizontal, vertical] =
    kind === "portrait"
      ? [72, 120]
      : kind === "landscape"
        ? [120, 72]
        : [88, 88];
  return {
    x: horizontal,
    y: vertical,
    width: composition.width - horizontal * 2,
    height: composition.height - vertical * 2,
  };
};

export const stack = (
  area: LayoutRect,
  count: number,
  gap: number,
): readonly LayoutRect[] => {
  assertPositive(area.width, area.height, count);
  if (!Number.isInteger(count) || gap < 0) {
    throw new LayoutError();
  }
  const cellHeight = (area.height - gap * (count - 1)) / count;
  assertPositive(cellHeight);
  return Array.from({ length: count }, (_, index) => ({
    x: area.x,
    y: area.y + index * (cellHeight + gap),
    width: area.width,
    height: cellHeight,
  }));
};

export const split = (
  area: LayoutRect,
  leadingRatio = 0.5,
  gap = 0,
): { readonly leading: LayoutRect; readonly trailing: LayoutRect } => {
  assertPositive(area.width, area.height);
  if (leadingRatio <= 0 || leadingRatio >= 1 || gap < 0 || gap >= area.width) {
    throw new LayoutError();
  }
  const available = area.width - gap;
  const leadingWidth = available * leadingRatio;
  return {
    leading: { ...area, width: leadingWidth },
    trailing: {
      x: area.x + leadingWidth + gap,
      y: area.y,
      width: available - leadingWidth,
      height: area.height,
    },
  };
};

export interface FitTextInput {
  readonly text: string;
  readonly maxWidth: number;
  readonly maxHeight: number;
  readonly preferredSize: number;
  readonly minSize: number;
  readonly lineHeight: number;
}

export interface FitTextResult {
  readonly fontSize: number;
  readonly lines: number;
  readonly overflow: boolean;
}

const measureText = (input: FitTextInput, fontSize: number) => {
  const charactersPerLine = Math.max(
    1,
    Math.floor(input.maxWidth / (fontSize * 0.56)),
  );
  const lines = Math.max(1, Math.ceil(input.text.length / charactersPerLine));
  return { lines, height: lines * fontSize * input.lineHeight };
};

export const fitText = (input: FitTextInput): FitTextResult => {
  assertPositive(
    input.maxWidth,
    input.maxHeight,
    input.preferredSize,
    input.minSize,
    input.lineHeight,
  );
  if (input.minSize > input.preferredSize) {
    throw new LayoutError();
  }
  for (
    let fontSize = input.preferredSize;
    fontSize >= input.minSize;
    fontSize -= 1
  ) {
    const measurement = measureText(input, fontSize);
    if (measurement.height <= input.maxHeight) {
      return { fontSize, lines: measurement.lines, overflow: false };
    }
  }
  return {
    fontSize: input.minSize,
    lines: measureText(input, input.minSize).lines,
    overflow: true,
  };
};

export const brandColor = (
  key:
    | "background"
    | "surface"
    | "textPrimary"
    | "textSecondary"
    | "accent"
    | "positive"
    | "warning",
) => `brand.colors.${key}` as const;
