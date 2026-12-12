<script lang="ts">
  import { phoneState, systemBarTheme } from "../../store/phone";
  import { cameraActive } from "../../store/camera";
  import { playClickSound } from "../../utils/audio";

  function goHome() {
    if ($phoneState.activeApp !== null || $cameraActive) {
      playClickSound();
      // カメラ撮影中にホームへ戻る場合は、カメラも明示的に終了させる
      // （CameraOverlayのonDestroyがプレビュー停止/横向き解除を後始末する）
      if ($cameraActive) cameraActive.set(false);
      phoneState.update((state) => ({ ...state, activeApp: null }));
    }
  }

  // バーの色は共有ストア systemBarTheme（ホーム=壁紙輝度 / 常時暗色アプリ=dark / それ以外=テーマ）で決定
  let isDark = $derived($systemBarTheme === 'dark');
</script>

<div class="absolute bottom-1 left-0 right-0 flex justify-center z-50 pb-1 pointer-events-none">
  <!--
    iOSのホームインジケーター（下部のバー）
    背景の明るさに合わせて、白または黒のバーを表示します。
  -->
  <button
    class="w-32 h-1.5 rounded-full transition-all duration-300 focus:outline-none pointer-events-auto {isDark ? 'bg-white' : 'bg-black'}"
    onclick={goHome}
    aria-label="Home"
  ></button>
</div>
