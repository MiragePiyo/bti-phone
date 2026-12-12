/**
 * 画像のURLを受け取り、Canvas上で画像の平均輝度を測定し、
 * 明るい背景 ('light') か暗い背景 ('dark') かを判定します。
 */
export async function getWallpaperTheme(url: string): Promise<'light' | 'dark'> {
  if (!url || url.trim() === '') {
    return 'dark'; // デフォルトは暗いと仮定
  }

  return new Promise((resolve) => {
    const img = new Image();
    
    // CORSエラーを極力回避するための設定
    img.crossOrigin = 'anonymous';

    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        // パフォーマンスのために小さく描画
        canvas.width = 10;
        canvas.height = 10;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve('dark');
          return;
        }

        ctx.drawImage(img, 0, 0, 10, 10);
        
        let imgData;
        try {
          imgData = ctx.getImageData(0, 0, 10, 10);
        } catch (e) {
          // キャンバスが汚染された（CORS制限による）場合、フォールバック
          console.warn("CORS limitation prevented analyzing image pixels directly.", e);
          resolve('dark');
          return;
        }

        const data = imgData.data;
        let colorSum = 0;
        let count = 0;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];

          // 透過度の高いピクセルは無視
          if (a < 50) continue;

          // HSP明度判定アルゴリズム (人間の視覚心理に基づく重み付け)
          const brightness = Math.sqrt(
            0.299 * (r * r) +
            0.587 * (g * g) +
            0.114 * (b * b)
          );
          colorSum += brightness;
          count++;
        }

        if (count === 0) {
          resolve('dark');
          return;
        }

        const avgBrightness = colorSum / count;
        // 輝度が127.5（0~255の中間値）より大きければ「明るい（light）」と判定する
        resolve(avgBrightness > 127.5 ? 'light' : 'dark');
      } catch (err) {
        console.error("Error analyzing image brightness:", err);
        resolve('dark');
      }
    };

    img.onerror = () => {
      console.warn("Failed to load wallpaper image for brightness detection:", url);
      resolve('dark');
    };

    img.src = url;
  });
}
