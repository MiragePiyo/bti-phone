// カメラアプリの動画録画。MediaRecorderでcanvas(cropMirrorの出力)をWebM(VP8)へ
// 録画し、上限秒数で自動停止、完了後にbase64 data URIをコールバックで返す。
// 録画中、canvasへの描画自体(cropMirror.renderFrame()の連続呼び出し)は
// CameraOverlay.svelte側がgameviewのonFrameから行う(このモジュールは録画のみ担当)。

export interface VideoRecorderCallbacks {
  onProgress(elapsedSec: number, maxSec: number): void;
  onFinished(base64: string, durationSec: number): void;
  onError(e: unknown): void;
}

export interface VideoRecorderHandle {
  // 手動停止(シャッター再タップ等)。上限秒数到達時は内部で自動的に呼ばれる。
  stop(): void;
}

const PROGRESS_INTERVAL_MS = 200;
const VIDEO_BITS_PER_SECOND = 2_500_000;

function pickMimeType(): string {
  if (
    typeof MediaRecorder !== "undefined" &&
    MediaRecorder.isTypeSupported("video/webm;codecs=vp8")
  ) {
    return "video/webm;codecs=vp8";
  }
  return "video/webm";
}

export function startVideoRecording(
  sourceCanvas: HTMLCanvasElement,
  maxDurationSec: number,
  callbacks: VideoRecorderCallbacks,
): VideoRecorderHandle {
  const mimeType = pickMimeType();
  const stream = sourceCanvas.captureStream(30);
  const recorder = new MediaRecorder(stream, {
    mimeType,
    videoBitsPerSecond: VIDEO_BITS_PER_SECOND,
  });

  const chunks: Blob[] = [];
  const startedAt = performance.now();
  let stopped = false;
  let progressHandle = 0;

  const cleanup = () => {
    window.clearInterval(progressHandle);
    for (const track of stream.getTracks()) track.stop();
  };

  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };

  recorder.onstop = () => {
    cleanup();
    const durationSec = (performance.now() - startedAt) / 1000;
    const blob = new Blob(chunks, { type: mimeType });

    // 録画開始直後に停止した(スマホを即閉じた等)場合、MediaRecorderは
    // ondataavailableを一度も発火させずに終わるため、blobが0バイトになる。
    // このまま進めるとFileReaderは "data:video/webm;codecs=vp8;base64," という
    // 「本体が空のdata URI」を返し、Lua側の `base64 == ''` チェックをすり抜けて
    // 空ファイルのアップロードまで到達してしまう。ここで打ち切る。
    if (blob.size === 0) {
      callbacks.onError(new Error("録画が短すぎます(データがありません)"));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      callbacks.onFinished(String(reader.result), durationSec);
    };
    reader.onerror = () => {
      callbacks.onError(reader.error ?? new Error("動画データの変換に失敗しました"));
    };
    reader.readAsDataURL(blob);
  };

  recorder.onerror = (e) => {
    cleanup();
    callbacks.onError(e);
  };

  recorder.start();

  progressHandle = window.setInterval(() => {
    const elapsed = (performance.now() - startedAt) / 1000;
    callbacks.onProgress(elapsed, maxDurationSec);
    if (elapsed >= maxDurationSec && !stopped) {
      stopped = true;
      recorder.stop();
    }
  }, PROGRESS_INTERVAL_MS);

  return {
    stop() {
      if (stopped) return;
      stopped = true;
      recorder.stop();
    },
  };
}
