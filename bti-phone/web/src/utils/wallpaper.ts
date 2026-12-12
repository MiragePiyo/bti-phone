/**
 * 壁紙URLをスマホ画面向けに縮小し、明るさ判定も同じ読み込みで一度だけ行う。
 * blob URL は呼び出し側が URL 変更時に revoke する。
 */

export type WallpaperTheme = "light" | "dark";

export type PreparedWallpaper = {
  displayUrl: string;
  theme: WallpaperTheme;
  blobUrl: string | null;
};

function themeFromCanvas(source: HTMLCanvasElement): WallpaperTheme {
  const canvas = document.createElement("canvas");
  canvas.width = 10;
  canvas.height = 10;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "dark";

  ctx.drawImage(source, 0, 0, 10, 10);
  let imgData: ImageData;
  try {
    imgData = ctx.getImageData(0, 0, 10, 10);
  } catch {
    return "dark";
  }

  const data = imgData.data;
  let colorSum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const a = data[i + 3];
    if (a < 50) continue;
    const brightness = Math.sqrt(
      0.299 * (r * r) + 0.587 * (g * g) + 0.114 * (b * b),
    );
    colorSum += brightness;
    count++;
  }
  if (count === 0) return "dark";
  return colorSum / count > 127.5 ? "light" : "dark";
}

function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("wallpaper image load failed"));
    img.src = url;
  });
}

function drawScaled(img: HTMLImageElement, maxSide: number): HTMLCanvasElement {
  const w = img.naturalWidth || img.width;
  const h = img.naturalHeight || img.height;
  const long = Math.max(w, h);
  const factor = long > maxSide && maxSide > 0 ? maxSide / long : 1;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * factor));
  canvas.height = Math.max(1, Math.round(h * factor));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2d context unavailable");
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

function canvasToJpegBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("toBlob failed"));
      },
      "image/jpeg",
      0.85,
    );
  });
}

export async function prepareWallpaper(
  url: string,
  maxSide: number,
): Promise<PreparedWallpaper> {
  if (!url || url.trim() === "") {
    return { displayUrl: "", theme: "dark", blobUrl: null };
  }

  try {
    const img = await loadImage(url);
    const canvas = drawScaled(img, maxSide);
    const theme = themeFromCanvas(canvas);
    const blob = await canvasToJpegBlob(canvas);
    const blobUrl = URL.createObjectURL(blob);
    return { displayUrl: blobUrl, theme, blobUrl };
  } catch (err) {
    console.warn("壁紙の縮小に失敗したので元のURLを使います", err);
    return { displayUrl: url, theme: "dark", blobUrl: null };
  }
}
