<script lang="ts">
  import { phoneState } from "../../store/phone";
  import { settingsState } from "../../store/settings";
  import { visibility } from "../../store/stores.svelte";
  import { cameraLandscape } from "../../store/camera";
  import { fetchNui } from "../../utils/fetchNui";
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { debugData } from "../../utils/debugData";
  import { isBrowserPreview, isPeekPreview } from "../../utils/preview";
  import { prepareWallpaper } from "../../utils/wallpaper";
  import { fade } from "svelte/transition";
  import { untrack } from "svelte";
  import {
    prependNotifications,
    type PhoneNotification,
  } from "../../store/notifications";
  import NotificationCard from "./NotificationCard.svelte";
  import VisibilityProvider from "../../providers/VisibilityProvider.svelte";
  import { type Snippet } from "svelte";
  // アセットは import して Vite に処理させる（base設定を尊重した相対URLで出力され、
  // public配下の絶対パス参照(FiveM NUIで404になる)を回避できる）
  import phoneFrame from "@assets/phone_frame.svg";

  let { children }: { children: Snippet } = $props();

  // スマホ本体の枠サイズ（phone_frame.svg の比率に合わせた固定値）
  const FRAME_WIDTH = 454;
  const FRAME_HEIGHT = 918;
  // peek時に見せる「窓」の高さ（ステータスバー+通知カードがちょうど収まる分だけ）
  const PEEK_WINDOW_HEIGHT = 200;
  // full 時の下マージン。peek はこの分だけ画面下端まで出すので、窓の高さに足す
  const FULL_BOTTOM_MARGIN = 48;
  const CLIP_HEIGHT = FRAME_HEIGHT + FULL_BOTTOM_MARGIN;
  // 画面領域（ベゼル内側）の長辺。縮小の上限は「実寸の2倍」
  const SCREEN_LONG_SIDE = FRAME_HEIGHT - 40;

  const PEEK_PREVIEW_NOTIFICATION: PhoneNotification = {
    id: 9001,
    app: "レッカー",
    appId: null,
    title: "レッカー車が到着します",
    message: "あと約2分で現場に到着予定です",
    icon: "car",
    iconColor: "text-orange-500",
    isRead: false,
    createdAt: new Date().toISOString(),
  };

  // ブラウザ開発時に peek アニメーションを確認するためのデバッグ発火。
  // プレビュー撮影中に重なると画面が隠れるので、クエリ付きでは出さない。
  if (!isBrowserPreview())
    debugData<PhoneNotification>(
      [
        {
          action: "notification:peek",
          data: PEEK_PREVIEW_NOTIFICATION,
        },
      ],
      2500,
    );

  // 表示中のpeek通知と、下から「にょきっ」と出ているかどうか
  let current = $state<PhoneNotification | null>(null);
  /** まとめpeek時、カード以外に届いた件数（LockScreen の「他N件の通知」と同じ数え方） */
  let peekHiddenCount = $state(0);
  let peeking = $state(false);
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  const PEEK_BATCH_MS = 1500;
  let peekBatch: PhoneNotification[] = [];
  let peekBatchTimer: ReturnType<typeof setTimeout> | null = null;

  if (isPeekPreview()) {
    current = PEEK_PREVIEW_NOTIFICATION;
    peeking = true;
  }

  // 最初の1件はすぐに出す（1件だけのときに待たせない）。続けて 1.5 秒以内に届いた分だけを貯め、
  // 窓が閉じたときに1回のストア更新でまとめて入れ、最新＋「他N件」のカードに差し替える。
  let peekBatchShown = 0;
  function flushPeekBatch() {
    peekBatchTimer = null;
    const items = peekBatch;
    peekBatch = [];
    if (items.length === 0) return;
    prependNotifications(items);
    const newest = items[items.length - 1];
    peekHiddenCount = peekBatchShown + items.length - 1;
    show(newest);
  }

  // スマホが閉じている時に届いた通知を peek 表示する
  useNuiEvent<PhoneNotification>("notification:peek", (n) => {
    if (peekBatchTimer !== null) {
      peekBatch.push(n);
      return;
    }
    prependNotifications([n]);
    peekHiddenCount = 0;
    peekBatchShown = 1;
    peekBatch = [];
    show(n);
    peekBatchTimer = setTimeout(flushPeekBatch, PEEK_BATCH_MS);
  });

  function show(n: PhoneNotification) {
    if (hideTimer) clearTimeout(hideTimer);
    current = n;
    peeking = true;
    // 約5秒で引っ込める
    hideTimer = setTimeout(() => {
      peeking = false;
    }, 5000);
  }

  // ユーザー操作(Mキー等)で全画面表示中か
  let fullOpen = $derived($visibility);

  // 全画面が開かれたら peek の役目は終わりなので消しておく。これを消さないと、
  // peek表示中に開いてすぐ閉じた場合、閉じた後に古いpeekが復活して見えてしまう。
  $effect(() => {
    if (fullOpen && peeking) {
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = null;
      peeking = false;
    }
  });

  // 表示モード: ユーザー操作による全画面表示か、通知によるpeek表示か、非表示か。
  // この1つの値だけでスマホ本体のスライド位置・窓の大きさが決まる。
  let mode = $derived<"full" | "peek" | "hidden">(
    fullOpen ? "full" : peeking ? "peek" : "hidden",
  );

  // 非全画面時はz-40、全画面時は他要素と同じz-50。
  let wrapperZ = $derived(mode === "full" ? "z-50" : "z-40");
  let pointerEventsClass = $derived(
    mode === "full" ? "pointer-events-auto" : "pointer-events-none",
  );

  // --- 横向き全画面モード（カメラアプリのモードバーから切り替え） ---
  // スマホの枠（phone_frame.svg）の比率を基準に、フレームを90度回転させて配置する。
  // 最小マージン15%(=画面の85%以内)を保証しつつ、スマホサイズ設定(scale)にも連動する。
  let landscape = $derived($cameraLandscape);

  let viewportW = $state(
    typeof window !== "undefined" ? window.innerWidth : 1920,
  );
  let viewportH = $state(
    typeof window !== "undefined" ? window.innerHeight : 1080,
  );
  $effect(() => {
    const onResize = () => {
      viewportW = window.innerWidth;
      viewportH = window.innerHeight;
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  // ダークモードクラスを親コンテナに適用するためのクラス文字列を生成 (Svelte 5の $derived)
  let themeClass = $derived($phoneState.theme === "dark" ? "dark" : "");

  // 拡大縮小率 (0.5〜2.5 = 50%〜250%の倍率として保持する。
  // localStorage/DBの破損データや旧バージョンの値(パーセンテージ表記の名残など)で
  // 範囲外の値になっている場合はデフォルトの1.0(100%)にフォールバックする)
  let scale = $derived(
    typeof $phoneState.scale === "number" &&
      $phoneState.scale >= 0.5 &&
      $phoneState.scale <= 2.5
      ? $phoneState.scale
      : 1.0,
  );

  // 横向き時の実効スケール。scale適用後のサイズが画面の85%を超える場合はさらに縮小する。
  let landscapeScale = $derived.by(() => {
    const w = FRAME_HEIGHT * scale;
    const h = FRAME_WIDTH * scale;
    const maxW = viewportW * 0.85;
    const maxH = viewportH * 0.85;
    const clamp = Math.min(1, maxW / w, maxH / h);
    return scale * clamp;
  });

  // 縦向き: 窓の大きさは常に最終サイズ。開閉は translateY と clip-path だけ。
  let portraitSlideY = $derived(
    mode === "full"
      ? 0
      : mode === "peek"
        ? CLIP_HEIGHT - PEEK_WINDOW_HEIGHT
        : CLIP_HEIGHT,
  );
  let portraitClipPath = $derived(
    mode === "full"
      ? "inset(0)"
      : mode === "peek"
        ? `inset(${CLIP_HEIGHT - PEEK_WINDOW_HEIGHT}px 0 0 0)`
        : "inset(100% 0 0 0)",
  );

  let windowStyle = $derived.by(() => {
    if (landscape) {
      return [
        `top: ${(viewportH - FRAME_WIDTH) / 2}px`,
        `left: ${(viewportW - FRAME_HEIGHT) / 2}px`,
        `width: ${FRAME_HEIGHT}px`,
        `height: ${FRAME_WIDTH}px`,
        `transform: scale(${landscapeScale})`,
        `transform-origin: center`,
        `clip-path: inset(0)`,
      ].join("; ");
    }
    return [
      `top: ${viewportH - FULL_BOTTOM_MARGIN - FRAME_HEIGHT}px`,
      `left: ${viewportW - 48 - FRAME_WIDTH}px`,
      `width: ${FRAME_WIDTH}px`,
      `height: ${CLIP_HEIGHT}px`,
      // scale は窓に掛ける。本体に掛けると、拡大した本体が等倍の窓（overflow-hidden）で切られ右下しか映らない
      `transform: scale(${scale})`,
      `transform-origin: bottom right`,
      `clip-path: ${portraitClipPath}`,
    ].join("; ");
  });

  let frameStyle = $derived(
    landscape
      ? `top: 50%; left: 50%; width: ${FRAME_WIDTH}px; height: ${FRAME_HEIGHT}px; transform: translate(-50%, -50%) rotate(-90deg);`
      : `top: 0; left: 0; width: ${FRAME_WIDTH}px; height: ${FRAME_HEIGHT}px; transform: translateY(${portraitSlideY}px);`,
  );

  // 縮小済み blob URL（失敗時は元の URL）。開閉では差し替えない。
  let wallpaperDisplayUrl = $state("");
  let wallpaperStyle = $derived(
    wallpaperDisplayUrl
      ? `background-image: url(${JSON.stringify(wallpaperDisplayUrl)}); background-size: cover; background-position: center;`
      : "",
  );
  let wallpaperHidden = $derived(
    $phoneState.activeApp !== null && mode === "full",
  );

  // ステータス行の文字色（peek表示用）。壁紙がある場合は StatusBar.svelte と同じく
  // wallpaperTheme（画像の明るさ判定）に従う。壁紙が無い場合の背景は bg-black 固定なので白で確定。
  let statusTextColor = $derived(
    $phoneState.wallpaperUrl && $phoneState.wallpaperTheme === "light"
      ? "#000000"
      : "#ffffff",
  );

  // wallpaperUrl が変わったときだけ縮小する（開閉・activeApp では走らせない）。
  // 縮小に失敗したら元の URL のまま出す。古い blob は必ず revoke する。
  let lastWallpaperUrl: string | undefined;
  let currentBlobUrl: string | null = null;
  $effect(() => {
    const currentUrl = $phoneState.wallpaperUrl;
    if (currentUrl === lastWallpaperUrl) return;
    lastWallpaperUrl = currentUrl;

    const previousBlob = currentBlobUrl;
    currentBlobUrl = null;

    if (!currentUrl) {
      wallpaperDisplayUrl = "";
      if (previousBlob) URL.revokeObjectURL(previousBlob);
      return;
    }

    wallpaperDisplayUrl = currentUrl;
    const maxSide = SCREEN_LONG_SIDE * 2 * untrack(() => scale);
    let cancelled = false;

    prepareWallpaper(currentUrl, maxSide).then((result) => {
      if (cancelled || lastWallpaperUrl !== currentUrl) {
        if (result.blobUrl) URL.revokeObjectURL(result.blobUrl);
        return;
      }
      wallpaperDisplayUrl = result.displayUrl;
      currentBlobUrl = result.blobUrl;
      if (previousBlob) URL.revokeObjectURL(previousBlob);
      phoneState.update((state) => {
        if (state.wallpaperTheme !== result.theme) {
          return { ...state, wallpaperTheme: result.theme };
        }
        return state;
      });
    });

    return () => {
      cancelled = true;
    };
  });

  $effect(() => {
    return () => {
      if (currentBlobUrl) {
        URL.revokeObjectURL(currentBlobUrl);
        currentBlobUrl = null;
      }
    };
  });

  function handleMouseEnter() {
    fetchNui("setCursorHover", { hover: true }).catch(() => {});
  }

  function handleMouseLeave() {
    fetchNui("setCursorHover", { hover: false }).catch(() => {});
  }
</script>

<!--
  スマホ本体の統一描画コンポーネント。
  ユーザー操作による全画面表示(full)と、通知による覗き見表示(peek)を同じ
  スライドアニメーション・同じ固定配置(pr-12 pb-12)で描画する。
  以前は PhoneContainer(全画面用) と NotificationPeek(peek用) が別々の
  固定配置・別々の状態で描画しており、位置ずれや二重表示の原因になっていた。
-->
<div
  class="fixed inset-0 {wrapperZ} pointer-events-none bg-transparent! {themeClass}"
>
  <!-- 覗き窓: 大きさは最終サイズに固定。開閉は transform と clip-path だけ（縦向き）。
       横向き全画面時は画面中央に、90度回転させて配置する。 -->
  <div
    class="fixed overflow-hidden {pointerEventsClass} transition-[transform,opacity,clip-path] duration-300 ease-out"
    style={windowStyle}
    onmouseenter={handleMouseEnter}
    onmouseleave={handleMouseLeave}
    role="presentation"
  >
    <!-- フレーム本体: 縦向きは translateY でスライドするだけ。scale は窓側（本体に掛けると窓で切られる）。
         横向きはフレーム画像・画面表示領域・中身のUIをまとめて剛体として90度回転させる
         （中身の文字/インジケーターは縦向きレイアウトのまま横倒しになって構わない仕様）。 -->
    <div
      class="absolute transition-[transform,opacity] duration-300 ease-out"
      style={frameStyle}
    >
      <!-- フレーム画像 (SVG) -->
      <img
        src={phoneFrame}
        class="absolute inset-0 w-full h-full pointer-events-none z-50"
        alt=""
      />

      <!-- 実際の画面表示領域 (SVGの透過部分にぴったり合うように配置)。
           横向き時もフレーム本体ごと回転するため、余白の数値は縦向きと共通のままでよい。 -->
      <!-- transform を明示的に持たせることで、この要素自身を position:fixed な子孫
           （Konsta SheetやPopup等）のcontaining blockにする。これが無いと、fixed要素は
           一段外側の「窓」div（scale()を持つ・ベゼル込みのフレーム全体サイズ）を基準に配置され、
           実際の画面表示領域(この24px内側)からズレてベゼル画像の下に食い込んで見えてしまう。 -->
      <div
        class="absolute overflow-hidden flex flex-col z-0 bg-black"
        style="top: 20px; bottom: 20px; left: 24px; right: 24px; border-radius: 48px; transform: translateZ(0);"
      >
        <!-- 壁紙は URL がある間ずっとマウントする。アプリ表示中は隠すだけで外さない。 -->
        {#if $phoneState.wallpaperUrl}
          <div
            class="absolute inset-0 z-0"
            style="{wallpaperStyle}; visibility: {wallpaperHidden
              ? 'hidden'
              : 'visible'};"
          ></div>
        {/if}
        <VisibilityProvider>
          {@render children()}
        </VisibilityProvider>

        <!-- peek表示中の簡易ステータスバー+通知カード -->
        {#if mode !== "full" && current}
          <!-- ステータスバー相当。StatusBar.svelte のレイアウト（時刻位置・アイコン配置・
               サイズ）をそのまま流用。文字色は壁紙の明るさ(wallpaperTheme)に応じて
               白/黒を切り替える（本物のホーム画面のStatusBarと同じロジック）。 -->
          <div
            class="relative h-15.5 flex items-center justify-between z-20 shrink-0"
          >
            <div
              class="transition-colors duration-300"
              style="color: {statusTextColor}; width: 84.8px; height: 22px; font-family: 'SFPro-Semibold', -apple-system, sans-serif; font-size: 17px; font-weight: 600; text-align: center; line-height: 22px; margin-left: 31px; margin-top: 1px;"
            >
              Botamo
            </div>

            <div class="flex-1"></div>

            <div
              class="relative transition-colors duration-300"
              style="color: {statusTextColor}; width: 108px; height: 26px; margin-right: 24px; margin-top: 1px;"
            >
              {#if $settingsState.cellular}
                <div
                  class="absolute left-[18.1px] top-0 bottom-0 flex items-center"
                  transition:fade={{ duration: 300 }}
                >
                  <ion-icon
                    name="cellular"
                    style="font-size: 18px; color: {statusTextColor};"
                  ></ion-icon>
                </div>
              {/if}
              {#if $settingsState.wifi}
                <div
                  class="absolute top-0 bottom-0 flex items-center"
                  style="left: 45.8px; margin-top: -0.5px;"
                  transition:fade={{ duration: 300 }}
                >
                  <ion-icon
                    name="wifi"
                    style="font-size: 18px; color: {statusTextColor};"
                  ></ion-icon>
                </div>
              {/if}
              <div
                class="absolute right-[11.7px] top-0 bottom-0 flex items-center"
                style="margin-top: 0.5px;"
              >
                <ion-icon
                  name="battery-full"
                  style="font-size: 24px; color: {statusTextColor};"
                ></ion-icon>
              </div>
            </div>
          </div>

          <!-- 通知カード -->
          <div class="relative z-10 px-3 flex flex-col gap-2">
            <NotificationCard notification={current} />
            {#if peekHiddenCount > 0}
              <div
                class="text-center text-xs font-medium py-2 rounded-2xl bg-white/60 dark:bg-gray-800/60 text-black/70 dark:text-white/80"
              >
                他{peekHiddenCount}件の通知
              </div>
            {/if}
          </div>
        {/if}
      </div>
    </div>
  </div>
</div>
