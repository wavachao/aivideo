export interface FontBarrierSource {
  readonly ready: Promise<unknown>;
  load(font: string): PromiseLike<Iterable<unknown>>;
  check(font: string): boolean;
}

export class RenderFontError extends Error {
  readonly code = "RENDER_FONT_MISSING" as const;

  constructor(readonly targetId: string) {
    super("RENDER_FONT_MISSING");
    this.name = "RenderFontError";
  }
}

export const waitForFonts = async (
  families: readonly string[],
  source: FontBarrierSource,
): Promise<void> => {
  await source.ready;
  for (const family of [...new Set(families)]) {
    const declaration = `16px "${family.replaceAll('"', "")}"`;
    await source.load(declaration);
    if (!source.check(declaration)) throw new RenderFontError(family);
  }
};
