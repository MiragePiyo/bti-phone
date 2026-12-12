// gameview(lib/gameview.ts)が「妥当」と判定したフレームだけを永続canvasへコピーし
// 続けるモジュール。妥当と判定されなかったフレームはコピーをスキップするため、
// 表示側は常に直近の正常なフレームを映し続ける(黒つぶれ/ちらつきの代わりに、
// ごく稀に「1フレーム分だけ映像が止まる」というはるかに気付きにくい見え方になる)。

export interface FrameHold {
  liveCanvas: HTMLCanvasElement;
  // 呼び出し元がこのフレームを「有効」と判断した時だけ呼ぶ。src(gameviewの
  // WebGL canvas)の現在の内容をliveCanvasへコピーする。
  commit(): void;
}

export function createFrameHold(src: HTMLCanvasElement): FrameHold {
  const liveCanvas = document.createElement("canvas");
  const ctx = liveCanvas.getContext("2d");
  if (!ctx) throw new Error("2D Contextの取得に失敗しました");

  return {
    liveCanvas,
    commit() {
      if (src.width === 0 || src.height === 0) return;
      if (liveCanvas.width !== src.width || liveCanvas.height !== src.height) {
        liveCanvas.width = src.width;
        liveCanvas.height = src.height;
      }
      ctx.drawImage(src, 0, 0);
    },
  };
}
