<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { get } from "svelte/store";
  import { Segmented, SegmentedButton } from "konsta/svelte";
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { fetchNui } from "../../utils/fetchNui";
  import { phoneState } from "../../store/phone";
  import {
    cameraActive,
    cameraAttachMode,
    cameraLandscape,
    cameraQuickRecordPending,
    cameraRecording,
  } from "../../store/camera";
  import { createGameView, type GameViewHandle } from "../../lib/gameview";
  import { createFrameHold, type FrameHold } from "../../lib/frameHold";
  import { startCropMirror, type CropMirror } from "../../lib/cameraCanvas";
  import {
    startVideoRecording,
    type VideoRecorderHandle,
  } from "../../lib/videoRecorder";

  // カメラアプリの画面本体。PhoneFrame の画面領域内に描画され、プレイヤー自身の
  // 視点・操作は一切変更しない（マウスホイールによるズームのみ、望遠用のミラー
  // カメラのFOVを変更する形でclient/camera.lua側が処理する）。
  // 自撮りは廃止し、プレイヤーが振り返ることで代替する。
  // gameview(lib/gameview.ts)でゲーム画面をWebGLテクスチャとして直接受け取り、
  // lib/cameraCanvas.ts でスマホ画面のアスペクト比にクロップし続けてライブ
  // プレビューとして表示する（screencaptureへのポーリングは行わない）。

  interface Photo {
    id: number;
    url: string;
    location: string | null;
    created_at: string;
  }
  interface Video {
    id: number;
    url: string;
    location: string | null;
    created_at: string;
  }

  // PhoneFrame.svelte の FRAME_WIDTH/FRAME_HEIGHT・画面インセット(20/24px)と
  // 同期させること。横向き時、プレビュー画像だけをこの値を使って逆回転させる。
  const SCREEN_W = 454 - 24 - 24;
  const SCREEN_H = 918 - 20 - 20;

  // 動画録画の上限秒数。server/videos.luaのMAX_DURATIONと合わせること。
  const MAX_VIDEO_DURATION = 30;

  // gameviewのソースcanvas(非表示。妥当なフレームだけframeHold.liveCanvasへ
  // コピーされ、それが実際に画面へ表示される)のDOM要素参照
  let sourceCanvasEl: HTMLCanvasElement;
  let previewContainerEl!: HTMLDivElement;
  let gameView: GameViewHandle | null = null;
  let frameHold: FrameHold | null = null;
  let cropMirror: CropMirror | null = null;
  let videoRecorderHandle: VideoRecorderHandle | null = null;

  let flashOn = $state(false);
  let uploading = $state(false);
  let showFlashEffect = $state(false);
  let recordElapsed = $state(0);
  let recordMax = $state(MAX_VIDEO_DURATION);
  let cameraMode: "photo" | "video" = $state("photo");
  let facing: "back" | "front" = $state("back");
  let latestMedia = $state<{ type: "photo" | "video"; url: string } | null>(
    null,
  );

  async function loadLatestMedia() {
    try {
      const [photosRes, videosRes] = await Promise.all([
        fetchNui<Photo[]>("getPhotos"),
        fetchNui<Video[]>("getVideos"),
      ]);
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      const photos = Array.isArray(photosRes) ? photosRes : [];
      const videos = Array.isArray(videosRes) ? videosRes : [];
      const latestPhoto = photos[0];
      const latestVideo = videos[0];
      if (!latestPhoto && !latestVideo) {
        latestMedia = null;
      } else if (
        !latestVideo ||
        (latestPhoto && latestPhoto.created_at >= latestVideo.created_at)
      ) {
        latestMedia = { type: "photo", url: latestPhoto.url };
      } else {
        latestMedia = { type: "video", url: latestVideo.url };
      }
    } catch (e) {
      console.error("Failed to load latest media:", e);
    }
  }

  onMount(() => {
    loadLatestMedia();

    try {
      // gameviewのソースcanvasは非表示のまま(sourceCanvasEl)。gameviewは既定の
      // ダブルバッファリングで動くため描画バッファは合成後にクリアされ得る
      // (gameview.ts冒頭コメント参照)。frameHold.commit()はonFrame(drawArrays
      // 直後・同一フレーム内)から、かつ「妥当」と判定されたフレームでのみ呼び、
      // 実際に画面へ表示するframeHold.liveCanvasへコピーする(無効なフレームは
      // コピーをスキップし、直前の正常な内容をそのまま表示し続ける)。
      frameHold = createFrameHold(sourceCanvasEl);
      frameHold.liveCanvas.className = "w-full h-full object-cover";
      previewContainerEl.appendChild(frameHold.liveCanvas);

      // 撮影・録画はいずれもframeHold.liveCanvas(ホールドオーバー済みの安定した
      // 映像)を源にする。
      cropMirror = startCropMirror(frameHold.liveCanvas);
      cropMirror.setLandscape($cameraLandscape);

      gameView = createGameView(sourceCanvasEl, (isValid) => {
        if (isValid) frameHold?.commit();
        onGameViewFrame();
      });
    } catch (e) {
      console.error("Failed to start gameview preview:", e);
    }

    fetchNui("cameraPreviewStart").catch(() => {});

    // スマホを閉じた状態からのクイック録画ショートカット経由で開かれた場合、
    // 動画モードへ切り替えて録画を自動開始する
    if (get(cameraQuickRecordPending)) {
      cameraQuickRecordPending.set(false);
      quickToggleVideoRecording();
    }
  });

  onDestroy(() => {
    // 録画中にスマホを閉じた場合、録画データを破棄せず正常に完了させてから
    // アップロードする(MediaRecorder.stop()は非同期にonstopを発火させ、そこで
    // 撮れているところまでのblobを確定させる)。
    videoRecorderHandle?.stop();
    videoRecorderHandle = null;

    cropMirror?.destroy();
    cropMirror = null;
    gameView?.destroy();
    gameView = null;
    frameHold = null;

    fetchNui("cameraPreviewStop").catch(() => {});
    cameraLandscape.set(false);
    // スマホを閉じる等でCameraOverlayが破棄される全経路をここに集約し、
    // 録画中フラグ/カメラ起動フラグを確実にリセットする。これが無いと、
    // 録画中にスマホを閉じて再度開いた際、サーバー側の録画は止まっていても
    // UI上は録画中のまま(録画枠が復活する・写真モードなのに録画ボタンが
    // 押された表示になる等)の不整合状態が残ってしまう。
    cameraActive.set(false);
    cameraRecording.set(false);
  });

  useNuiEvent<boolean>("cameraSetFlash", (v) => {
    flashOn = !!v;
  });

  useNuiEvent<undefined>("cameraShutter", () => {
    showFlashEffect = true;
    setTimeout(() => (showFlashEffect = false), 150);
  });

  useNuiEvent<boolean>("cameraUploading", (v) => {
    uploading = !!v;
    if (v) cameraRecording.set(false);
  });

  // 撮影要求。WebGLの描画バッファはダブルバッファリングにより合成後クリアされ得る
  // ため、このイベントを受けた場でcanvasを読まず「撮影待ち」フラグだけを立て、
  // 実際のキャプチャはgameviewの次フレーム描画直後(onGameViewFrame)で行う。
  let pendingCapture: { location: string | null } | null = null;

  // Lua側(client/camera.lua)でフラッシュ演出・シャッター音・location取得が
  // 終わった合図。次フレームのプレビュー映像を撮影してアップロードする。
  useNuiEvent<{ location: string | null }>("cameraCaptureNow", (data) => {
    pendingCapture = { location: data.location };
  });

  // gameviewのonFrameから毎フレーム呼ばれる。
  // - 撮影待ちがある時: 描画直後の有効なWebGLバッファをクロップ用canvasへ
  //   コピー→JPEG化→アップロード依頼する(写真は一瞬だけコピーすれば良い)。
  // - 動画録画中: captureStream()の映像ソースであるcropMirror.outCanvasを
  //   毎フレーム更新し続ける必要があるため、renderFrame()を連続実行する。
  function onGameViewFrame() {
    if (pendingCapture) {
      capturePendingPhoto();
    }
    if (isRecordingActive) {
      cropMirror?.renderFrame();
    }
  }

  function capturePendingPhoto() {
    if (!pendingCapture || !cropMirror) return;
    const location = pendingCapture.location;
    pendingCapture = null;

    try {
      cropMirror.renderFrame();
      const base64 = cropMirror.capturePhoto();
      fetchNui("cameraUploadCropped", { base64, location }).catch((e) => {
        console.error("Failed to upload photo:", e);
        uploading = false;
      });
    } catch (e) {
      console.error("Failed to capture photo:", e);
      uploading = false;
    }
  }

  // --- 動画録画 ---
  // 録画はNUI側(MediaRecorder)で完結させる。Luaはlocation取得とアップロードの
  // 中継のみを担う(録画開始/停止・上限秒数・進捗表示は全てここで管理する)。
  let isRecordingActive = false;
  let recordingStarting = false;
  let recordingLocation: string | null = null;

  async function startRecording() {
    if (!cropMirror || recordingStarting || get(cameraRecording)) return;
    recordingStarting = true;

    try {
      const res = await fetchNui<{ location: string | null }>(
        "videoRecordBegin",
      );
      recordingLocation = res?.location ?? null;
    } catch (e) {
      console.error("Failed to begin recording:", e);
      recordingLocation = null;
    }

    recordElapsed = 0;
    recordMax = MAX_VIDEO_DURATION;
    cameraRecording.set(true);
    isRecordingActive = true;

    videoRecorderHandle = startVideoRecording(
      cropMirror.outCanvas,
      MAX_VIDEO_DURATION,
      {
        onProgress(elapsed, max) {
          recordElapsed = elapsed;
          recordMax = max;
        },
        onFinished(base64, durationSec) {
          finishRecording(base64, durationSec);
        },
        onError(e) {
          console.error("Recording error:", e);
          isRecordingActive = false;
          videoRecorderHandle = null;
          cameraRecording.set(false);
        },
      },
    );

    recordingStarting = false;
  }

  function stopRecording() {
    videoRecorderHandle?.stop();
  }

  // "data:video/webm;codecs=vp8;base64,XXXX" の XXXX 部分の長さ。
  // 中身が空(または実質空)のdata URIをサーバーへ送らないための判定に使う。
  function base64PayloadLength(dataUri: string): number {
    const marker = ";base64,";
    const i = dataUri.indexOf(marker);
    return i === -1 ? dataUri.length : dataUri.length - (i + marker.length);
  }

  function finishRecording(base64: string, durationSec: number) {
    isRecordingActive = false;
    videoRecorderHandle = null;
    cameraRecording.set(false);

    // 中身の無い動画はアップロードしない(videoRecorder.ts側でも0バイトを弾いているが、
    // ヘッダーだけのWebMが出来ることもあるため二重に防ぐ)。空データを送ると
    // ストレージに0バイトファイルと再生できないDBレコードだけが残る。
    if (base64PayloadLength(base64) < 1024) {
      uploading = false;
      cameraActive.set(false);
      return;
    }

    uploading = true;

    const location = recordingLocation;
    fetchNui("videoUploadBase64", {
      base64,
      location,
      duration: Math.round(durationSec),
    }).catch((e) => {
      console.error("Failed to upload video:", e);
      uploading = false;
    });
  }

  useNuiEvent<{
    success: boolean;
    cancelled?: boolean;
    message?: string;
    photo?: any;
    video?: any;
  }>("cameraDone", (data) => {
    uploading = false;
    cameraRecording.set(false);
    cameraActive.set(false);
    // ComposeTweet等が「撮影した写真をその場で添付したい」場合はcameraAttachModeがtrueになっており、
    // 写真アプリへの自動遷移をスキップする（呼び出し元が自身のcameraDoneリスナーで添付処理する）
    const attachMode = get(cameraAttachMode);
    cameraAttachMode.set(false);
    if (data.success && !attachMode) {
      phoneState.update((s) => ({ ...s, activeApp: "photos" }));
    }
    loadLatestMedia();
  });

  function formatElapsed(sec: number): string {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  async function toggleFlash() {
    try {
      const res = await fetchNui<{ flash: boolean }>("cameraToggleFlash");
      flashOn = !!res?.flash;
    } catch (e) {
      console.error("Failed to toggle flash:", e);
    }
  }

  function setMode(mode: "photo" | "video") {
    if (get(cameraRecording) || uploading) return;
    cameraMode = mode;
  }

  function toggleLandscape() {
    if (facing === "front") return; // 自撮り中は横向き切替を無効化する
    cameraLandscape.update((v) => {
      const next = !v;
      cropMirror?.setLandscape(next);
      return next;
    });
  }

  // イン/アウトカメラ切替。クロップ用canvasの左右反転(setMirror)はNUI側だけで
  // 完結するが、実際のカメラ挙動(頭にアタッチしたスクリプトカメラへの切替)は
  // client/camera.luaのcameraSetFacingで行う。一人称視点中はLua側がfrontへの
  // 切替を拒否する(success: false)ため、その場合はここで表示状態を巻き戻す。
  async function toggleFacing() {
    if (get(cameraRecording) || uploading) return;
    const next = facing === "back" ? "front" : "back";
    const prevLandscape = get(cameraLandscape);

    facing = next;
    cropMirror?.setMirror(next === "front");
    if (next === "front" && prevLandscape) {
      cameraLandscape.set(false);
      cropMirror?.setLandscape(false);
    }

    try {
      const res = await fetchNui<{ success: boolean; facing: "front" | "back" }>(
        "cameraSetFacing",
        { facing: next },
      );
      if (res && res.success === false) {
        facing = res.facing ?? "back";
        cropMirror?.setMirror(facing === "front");
        if (prevLandscape !== get(cameraLandscape)) {
          cameraLandscape.set(prevLandscape);
          cropMirror?.setLandscape(prevLandscape);
        }
      }
    } catch (e) {
      console.error("Failed to set camera facing:", e);
    }
  }

  function openLatestMedia() {
    // cameraActiveがtrueのままだとApp.svelte側のルーティングでCameraOverlayが
    // 優先表示され続け、activeAppを変えても画面が切り替わらないため、
    // カメラを明示的に終了してから写真アプリへ遷移する。
    cameraActive.set(false);
    phoneState.update((s) => ({ ...s, activeApp: "photos" }));
  }

  async function onShutter() {
    if (uploading) return;
    if (cameraMode === "video") {
      if (get(cameraRecording)) {
        stopRecording();
      } else {
        await startRecording();
      }
      return;
    }
    try {
      await fetchNui("cameraCapturePhoto");
    } catch (e) {
      console.error("Failed to trigger shutter:", e);
    }
  }

  // クイック録画ショートカット(マウスボタン等)の共通処理。動画モードを強制した上で
  // シャッターと同じトグル処理を呼ぶため、初回(録画開始)・2回目以降(録画停止)の
  // どちらも同じキーで行える。
  function quickToggleVideoRecording() {
    cameraMode = "video";
    onShutter();
  }

  // カメラが既に起動している状態(=このコンポーネントが既にマウント済み)でクイック
  // ショートカットが再度押された場合はここで受け取り、録画を停止する。
  // 初回(未起動からの起動)はマウント前にイベントが発火するため、代わりに
  // onMount側でcameraQuickRecordPendingフラグを見て処理する。
  useNuiEvent<undefined>("quickStartVideoRecording", () => {
    quickToggleVideoRecording();
  });
</script>

<div class="absolute inset-0 overflow-hidden select-none bg-black">
  <!-- gameviewソースcanvas(非表示)。FiveM側がこのテクスチャの中身をゲームの
       バックバッファへ差し替える(lib/gameview.ts参照)。妥当と判定されたフレーム
       だけがframeHold(lib/frameHold.ts)経由でpreviewContainerEl内のcanvasへ
       コピーされ、それが実際に表示される(lib/frameHold.ts参照)。 -->
  <canvas bind:this={sourceCanvasEl} class="hidden"></canvas>

  <!-- ライブプレビュー。周囲のUI(文字/アイコン)は横向き時もそのまま横倒しで
       よいが、映像自体は横向き時に逆回転させて正しく横長に見えるようにする。 -->
  <div
    bind:this={previewContainerEl}
    class="absolute overflow-hidden transition-[filter] duration-300 {$cameraRecording
      ? 'brightness-50'
      : ''}"
    style={$cameraLandscape
      ? `top: 50%; left: 50%; width: ${SCREEN_H}px; height: ${SCREEN_W}px; transform: translate(-50%, -50%) rotate(90deg);`
      : `inset: 0; width: 100%; height: 100%;`}
  ></div>

  <!-- 左上: フラッシュ切替 -->
  <button
    onclick={toggleFlash}
    class="absolute top-3 left-3 z-10 w-9 h-9 rounded-full bg-black/40 flex items-center justify-center active:scale-95 transition-transform"
    aria-label="フラッシュ切替"
  >
    <ion-icon
      name={flashOn ? "flash" : "flash-off"}
      class={flashOn ? "text-yellow-300" : "text-white/80"}
      style="font-size: 18px;"
    ></ion-icon>
  </button>

  <!-- 右上: イン/アウトカメラ切替(無効化中)。自撮りカメラの視点がPointCamAtPedBoneの
       狙点固定により常に体の中心を向いてしまい、まともな見た目にならないため
       ボタンのみ非表示にしている。ロジック(toggleFacing・client/camera.luaの
       front関連)はそのまま残してあるので、狙点の調整等で解決できたら復活させる。 -->
  {#if false}
    <button
      onclick={toggleFacing}
      class="absolute top-3 right-3 z-10 w-9 h-9 rounded-full bg-black/40 flex items-center justify-center active:scale-95 transition-transform"
      aria-label="イン/アウトカメラ切替"
    >
      <ion-icon
        name="camera-reverse-outline"
        class={facing === "front" ? "text-yellow-300" : "text-white/80"}
        style="font-size: 18px;"
      ></ion-icon>
    </button>
  {/if}

  <!-- 録画中インジケーター -->
  {#if $cameraRecording}
    <div class="absolute top-3 left-0 right-0 flex items-center justify-center z-10">
      <div class="flex items-center gap-1.5 bg-black/50 rounded-full px-2.5 py-0.5">
        <div class="w-2 h-2 rounded-full bg-red-500 animate-pulse"></div>
        <span class="text-[11px] text-white font-mono tabular-nums"
          >{formatElapsed(recordElapsed)} / {formatElapsed(recordMax)}</span
        >
      </div>
    </div>
  {/if}

  <!-- シャッターボタン(下部行より上、中央)。アップロード中はスピナーに差し替える -->
  <div
    class="absolute left-0 right-0 z-10 flex flex-col items-center gap-2"
    style="bottom: 104px;"
  >
    {#if uploading}
      <div
        class="w-11 h-11 border-4 border-white border-t-transparent rounded-full animate-spin"
      ></div>
      <span class="text-xs text-white drop-shadow-lg">アップロード中...</span>
    {:else}
      <button
        onclick={onShutter}
        class="w-16 h-16 rounded-full border-[3px] drop-shadow-lg transition-colors flex items-center justify-center active:scale-95 {$cameraRecording
          ? 'border-red-500'
          : cameraMode === 'video'
            ? 'border-red-400'
            : 'border-white/90'}"
        aria-label="シャッター"
      >
        <div
          class="rounded-full transition-all {$cameraRecording
            ? 'w-6 h-6 rounded-md bg-red-500'
            : cameraMode === 'video'
              ? 'w-12 h-12 bg-red-500'
              : 'w-13 h-13 bg-white'}"
        ></div>
      </button>
    {/if}
  </div>

  <!-- 下部行: サムネイル・モードスイッチ(動画/写真)・横向き切替 -->
  <div class="absolute bottom-5 left-4 right-4 z-10 flex items-center justify-between gap-2">
    <!-- 左: 直近の写真/動画サムネイル -->
    <button
      onclick={openLatestMedia}
      class="w-11 h-11 shrink-0 rounded-lg overflow-hidden border-2 border-white/70 bg-neutral-800 active:scale-95 transition-transform"
      aria-label="直近の写真/動画を見る"
    >
      {#if latestMedia?.type === "photo"}
        <img
          src={latestMedia.url}
          alt="直近の写真"
          class="w-full h-full object-cover"
        />
      {:else if latestMedia?.type === "video"}
        <video
          src={latestMedia.url}
          muted
          playsinline
          preload="metadata"
          class="w-full h-full object-cover pointer-events-none"
        ></video>
      {/if}
    </button>

    <!-- 中央: 動画/写真 スライドスイッチ（Segmentedはw-fullが前提のため、
         幅は親のflexではなく固定幅のラッパーで制御する。カメラ映像の上に置くため、
         非アクティブ時の文字色は常に白系で明示指定する（既定は明るい背景前提の配色のため）。 -->
    <div class="w-32 shrink-0">
      <Segmented strong rounded class="bg-black/40!">
        <SegmentedButton
          class={cameraMode === "video" ? "" : "text-white/80"}
          active={cameraMode === "video"}
          onClick={() => setMode("video")}
        >
          動画
        </SegmentedButton>
        <SegmentedButton
          class={cameraMode === "photo" ? "" : "text-white/80"}
          active={cameraMode === "photo"}
          onClick={() => setMode("photo")}
        >
          写真
        </SegmentedButton>
      </Segmented>
    </div>

    <!-- 右: 横向き切替(自撮り中は無効化) -->
    <button
      onclick={toggleLandscape}
      disabled={facing === "front"}
      class="w-11 h-11 shrink-0 rounded-full bg-black/40 flex items-center justify-center active:scale-95 transition-transform {facing ===
      'front'
        ? 'opacity-40'
        : ''}"
      aria-label="横向き切替"
    >
      <ion-icon
        name="phone-landscape-outline"
        class={$cameraLandscape ? "text-yellow-300" : "text-white/80"}
        style="font-size: 22px;"
      ></ion-icon>
    </button>
  </div>

  <!-- シャッター音に合わせた白フラッシュ演出 -->
  {#if showFlashEffect}
    <div class="absolute inset-0 bg-white/80 animate-pulse z-20"></div>
  {/if}
</div>
