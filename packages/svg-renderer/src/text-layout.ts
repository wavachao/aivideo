const isCjk = (character: string) =>
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(character);

const graphemeSegmenter = new Intl.Segmenter("und", {
  granularity: "grapheme",
});

const graphemes = (text: string): readonly string[] =>
  Array.from(graphemeSegmenter.segment(text), ({ segment }) => segment);

const characterWidth = (character: string, fontSize: number): number => {
  if (/\s/u.test(character)) return fontSize * 0.33;
  if (isCjk(character)) return fontSize;
  if (/[MW@#%&]/u.test(character)) return fontSize * 0.75;
  if (/[ilI1.,'`|!]/u.test(character)) return fontSize * 0.32;
  if (/[A-Z0-9]/u.test(character)) return fontSize * 0.64;
  return fontSize * 0.55;
};

const textWidth = (text: string, fontSize: number) =>
  graphemes(text).reduce(
    (width, character) => width + characterWidth(character, fontSize),
    0,
  );

const textUnits = (text: string): readonly string[] =>
  text.match(
    /\n|[^\S\n]+|[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]+/gu,
  ) ?? [];

const splitOversizedUnit = (
  unit: string,
  fontSize: number,
  maxWidth: number,
) => {
  const parts: string[] = [];
  let part = "";
  let width = 0;
  for (const character of graphemes(unit)) {
    const nextWidth = characterWidth(character, fontSize);
    if (part.length > 0 && width + nextWidth > maxWidth) {
      parts.push(part);
      part = character;
      width = nextWidth;
    } else {
      part += character;
      width += nextWidth;
    }
  }
  if (part.length > 0) parts.push(part);
  return parts;
};

export const wrapTextLines = (
  text: string,
  fontSize: number,
  maxWidth: number,
): readonly string[] => {
  const lines: string[] = [];
  let line = "";
  let pendingSpace = "";
  const pushLine = () => {
    lines.push(line);
    line = "";
    pendingSpace = "";
  };
  for (const unit of textUnits(text)) {
    if (unit === "\n") {
      pushLine();
      continue;
    }
    if (/^\s+$/u.test(unit)) {
      if (line.length > 0) pendingSpace = " ";
      continue;
    }
    if (line.length === 0 && textWidth(unit, fontSize) > maxWidth) {
      const parts = splitOversizedUnit(unit, fontSize, maxWidth);
      lines.push(...parts.slice(0, -1));
      line = parts.at(-1) ?? "";
      continue;
    }
    const candidate = `${line}${pendingSpace}${unit}`;
    if (line.length === 0 || textWidth(candidate, fontSize) <= maxWidth) {
      line = candidate;
      pendingSpace = "";
      continue;
    }
    pushLine();
    const parts = splitOversizedUnit(unit, fontSize, maxWidth);
    lines.push(...parts.slice(0, -1));
    line = parts.at(-1) ?? "";
  }
  lines.push(line);
  return lines;
};
