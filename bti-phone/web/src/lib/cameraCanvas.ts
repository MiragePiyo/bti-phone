// gameviewのフル画面canvas(ゲーム全体の映像)から、スマホ画面のアスペクト比に
// 中央クロップした映像を別canvasへ描画するモジュール。
// ライブプレビューはWebGLソースcanvasの直接表示+CSSクロップ(object-cover)で行う
// ため、このモジュールのコピーは「必要な瞬間だけ」実行する:
// - 写真撮影: 撮影時に renderFrame() を1回呼んでから capturePhoto()
// - 動画録画/WebRTC(将来): captureStream の映像源として renderFrame() を連続実行
// (毎フレーム常時コピーする実装は、ゲームネイティブ解像度のdrawImageがGPU負荷を
//  上乗せし、gameviewフック固有のティアリング/黒フレームを悪化させたため廃止)

// PhoneFrame.svelteの画面領域(CameraOverlay.svelteのSCREEN_W/SCREEN_H定数と同じ値)
// のアスペクト比。portrait時はこの比率で幅を絞り、landscape時は高さを絞る。
const PHONE_SCREEN_ASPECT = (454 - 24 - 24) / (918 - 20 - 20); // = 406 / 878

// 写真の解像度上限(px)。gameviewのソースcanvasはゲームのネイティブ解像度
// (4K環境なら2160px超)なのでノーキャップだとJPEGのbase64が数MBになり、
// アップロード先(Zipline)側で処理しきれず失敗する(413/502等)原因になる。
// 旧screencapture実装は screenshot 自体を maxWidth:1920 / maxHeight:1080 の
// 箱に収めてからクロップしていたため、portrait(高さ全量採用)の実質上限は
// 1080、landscape(幅全量採用)の実質上限は1920だった。同じ実効上限になるよう
// 向きごとに別の上限を適用する(単純に長辺1920で統一すると、portraitでは
// 高解像度モニタ環境で旧実装より大幅に大きい画像になってしまう)。
const MAX_PORTRAIT_HEIGHT = 1080;
const MAX_LANDSCAPE_WIDTH = 1920;

export interface CropMirror {
  outCanvas: HTMLCanvasElement;
  renderFrame(): void;
  setLandscape(v: boolean): void;
  setMirror(v: boolean): void;
  capturePhoto(): string;
  destroy(): void;
}

function get2dContext(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D Contextの取得に失敗しました");
  return ctx;
}

export function startCropMirror(src: HTMLCanvasElement): CropMirror {
  const outCanvas = document.createElement("canvas");
  const ctx = get2dContext(outCanvas);

  let landscape = false;
  let mirror = false;
  let destroyed = false;

  // ソースcanvasの現在の内容をクロップしてoutCanvasへコピーする。
  // 自前のrequestAnimationFrameループは持たず、必要なタイミングで呼び出し元が
  // 実行する(写真撮影時は1回、録画/WebRTC時は連続実行)。
  // 注意: WebGLソースの描画バッファは合成後にクリアされ得るため、必ずgameviewの
  // onFrameコールバック内(drawArrays直後・同一フレーム内)から呼ぶこと。
  function renderFrame() {
    if (destroyed) return;

    const srcW = src.width;
    const srcH = src.height;
    if (srcW > 0 && srcH > 0) {
      let sx: number, sy: number, sw: number, sh: number;
      if (landscape) {
        // 幅全量を採用し、高さをPHONE_SCREEN_ASPECT比で絞る(上下クロップ)
        sw = srcW;
        sh = Math.round(srcW * PHONE_SCREEN_ASPECT);
        sx = 0;
        sy = Math.round((srcH - sh) / 2);
      } else {
        // 高さ全量を採用し、幅をPHONE_SCREEN_ASPECT比で絞る(左右クロップ)
        sh = srcH;
        sw = Math.round(srcH * PHONE_SCREEN_ASPECT);
        sy = 0;
        sx = Math.round((srcW - sw) / 2);
      }

      if (outCanvas.width !== sw || outCanvas.height !== sh) {
        outCanvas.width = sw;
        outCanvas.height = sh;
      }

      ctx.save();
      if (mirror) {
        ctx.translate(sw, 0);
        ctx.scale(-1, 1);
      }
      ctx.drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
      ctx.restore();
    }
  }

  return {
    outCanvas,
    renderFrame,
    setLandscape(v: boolean) {
      landscape = v;
    },
    setMirror(v: boolean) {
      mirror = v;
    },
    capturePhoto() {
      // outCanvasの向きに応じて旧screencapture実装相当の実効上限を適用する
      // (landscapeフラグではなく実寸で判定し、常に正しい向きに合わせる)
      const isLandscapeShape = outCanvas.width > outCanvas.height;
      const limit = isLandscapeShape ? MAX_LANDSCAPE_WIDTH : MAX_PORTRAIT_HEIGHT;
      const currentLongEdge = isLandscapeShape ? outCanvas.width : outCanvas.height;

      if (currentLongEdge <= limit) {
        return outCanvas.toDataURL("image/jpeg", 0.9);
      }

      const scale = limit / currentLongEdge;
      const outputCanvas = document.createElement("canvas");
      outputCanvas.width = Math.round(outCanvas.width * scale);
      outputCanvas.height = Math.round(outCanvas.height * scale);
      const outputCtx = get2dContext(outputCanvas);
      outputCtx.drawImage(
        outCanvas,
        0,
        0,
        outputCanvas.width,
        outputCanvas.height,
      );
      return outputCanvas.toDataURL("image/jpeg", 0.9);
    },
    destroy() {
      destroyed = true;
    },
  };
}
