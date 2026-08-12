const SAFE_DOWNLOAD =
  /^[A-Za-z0-9][A-Za-z0-9._-]{0,119}\.(?:gif|json|mp4|png|svg|webm)$/u;

export const safeDownloadName = (filename: string): string => {
  if (!SAFE_DOWNLOAD.test(filename))
    throw new Error("UNSAFE_DOWNLOAD_FILENAME");
  return filename;
};

const clickDownload = (url: string, filename: string) => {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = safeDownloadName(filename);
  anchor.click();
};

export const downloadBlob = (blob: Blob, filename: string): void => {
  const url = URL.createObjectURL(blob);
  clickDownload(url, filename);
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 0);
};

export const downloadTextArtifact = (
  text: string,
  contentType: string,
  filename: string,
): void => {
  downloadBlob(new Blob([text], { type: contentType }), filename);
};

export const downloadPngFromSvg = async (
  svg: string,
  width: number,
  height: number,
  filename: string,
): Promise<void> => {
  const sourceUrl = URL.createObjectURL(
    new Blob([svg], { type: "image/svg+xml" }),
  );
  try {
    const image = new Image();
    image.src = sourceUrl;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");
    if (context === null) throw new Error("PNG_CANVAS_UNAVAILABLE");
    context.drawImage(image, 0, 0, width, height);
    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((value) => {
        if (value === null) reject(new Error("PNG_ENCODING_FAILED"));
        else resolve(value);
      }, "image/png");
    });
    downloadBlob(blob, filename);
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
};
