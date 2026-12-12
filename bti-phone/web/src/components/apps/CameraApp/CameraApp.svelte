<script lang="ts">
  import { onMount } from "svelte";
  import { cameraActive } from "../../../store/camera";

  // カメラアプリのアイコンをタップした瞬間に、実機のカメラアプリのように
  // すぐさまライブプレビュー(CameraOverlay)へ切り替える。
  // 実際の撮影UI・プレビューはすべて CameraOverlay.svelte 側で描画される
  // （App.svelte が $cameraActive を見て AppContainer の代わりに描画する）。
  onMount(() => {
    cameraActive.set(true);
  });
</script>
