<script lang="ts">
  import { currentTime, systemBarTheme } from "../../store/phone";
  import { settingsState } from "../../store/settings";
  import { statusBarHidden } from "../../store/statusBar";
  import { fade } from "svelte/transition";

  let timeString = $derived((() => {
    const hrs = $currentTime.getHours();
    const mins = $currentTime.getMinutes();
    const hrStr = String(hrs).padStart(2, "0");
    const minStr = String(mins).padStart(2, "0");
    return `${hrStr}:${minStr}`;
  })());

  // 文字色は共有ストア systemBarTheme（ホーム=壁紙輝度 / 常時暗色アプリ=dark / それ以外=テーマ）で決定
  let textColor = $derived($systemBarTheme === "dark" ? "#ffffff" : "#000000");
</script>

{#if !$statusBarHidden}
<div
  class="absolute top-0 left-0 right-0 h-15.5 flex items-center justify-between z-20 pointer-events-none"
>
  <!-- 時刻 -->
  <div
    class="transition-colors duration-300"
    style="color: {textColor}; width: 84.8px; height: 22px; font-family: 'SFPro-Semibold', -apple-system, sans-serif; font-size: 17px; font-weight: 600; text-align: center; line-height: 22px; margin-left: 31px; margin-top: 1px;"
  >
    {timeString}
  </div>

  <div class="flex-1"></div>

  <!-- ステータスアイコン群 (108x26の枠内で完結させつつ中央寄せ) -->
  <div
    class="relative transition-colors duration-300"
    style="color: {textColor}; width: 108px; height: 26px; margin-right: 24px; margin-top: 1px;"
  >
    {#if $settingsState.cellular}
      <div
        class="absolute left-[18.1px] top-0 bottom-0 flex items-center"
        transition:fade={{ duration: 300 }}
      >
        <ion-icon name="cellular" style="font-size: 18px; color: {textColor};"
        ></ion-icon>
      </div>
    {/if}
    {#if $settingsState.wifi}
      <div
        class="absolute top-0 bottom-0 flex items-center"
        style="left: 45.8px; margin-top: -0.5px;"
        transition:fade={{ duration: 300 }}
      >
        <ion-icon name="wifi" style="font-size: 18px; color: {textColor};"
        ></ion-icon>
      </div>
    {/if}
    <div
      class="absolute right-[11.7px] top-0 bottom-0 flex items-center"
      style="margin-top: 0.5px;"
    >
      <ion-icon name="battery-full" style="font-size: 24px; color: {textColor};"
      ></ion-icon>
    </div>
  </div>
</div>
{/if}
