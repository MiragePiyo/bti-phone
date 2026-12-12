// カメラのプレビュー/本撮影画像を、スマホ本体(phone_frame.svg)のアスペクト比に
// 合わせて中央クロップするための共通ユーティリティ。
// 元の枠の実寸(977 x 1970, portrait width:height)を基準アスペクト比とする。
export const PHONE_ASPECT = 977 / 1970;

function loadImage(base64: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("画像のデコードに失敗しました"));
    img.src = base64;
  });
}

/**
 * スクリーンショットのbase64(data URI)を、スマホの向きに応じて中央クロップする。
 * - portrait: 画像の高さ全体を採用し、幅を高さ×PHONE_ASPECTに絞る（左右クロップ）
 * - landscape: 画像の幅全体を採用し、高さを幅×PHONE_ASPECTに絞る（上下クロップ）
 */
export async function cropToPhoneAspect(
  base64: string,
  landscape: boolean,
): Promise<string> {
  const img = await loadImage(base64);

  let sx: number, sy: number, sw: number, sh: number;
  if (landscape) {
    sw = img.width;
    sh = Math.round(img.width * PHONE_ASPECT);
    sx = 0;
    sy = Math.round((img.height - sh) / 2);
  } else {
    sh = img.height;
    sw = Math.round(img.height * PHONE_ASPECT);
    sy = 0;
    sx = Math.round((img.width - sw) / 2);
  }

  const canvas = document.createElement("canvas");
  canvas.width = sw;
  canvas.height = sh;
  const ctx = canvas.getContext("2d");
  if (!ctx) return base64;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return canvas.toDataURL("image/jpeg", 0.9);
}
