<script lang="ts">
  import { ESTATE_COPY } from "./estateCopy";

  let { estate, onclick } = $props<{
    estate: any;
    onclick: () => void;
  }>();

  const statusLabel = $derived(
    !estate.bound
      ? "準備中"
      : estate.guildId != null
        ? "所有中"
        : "売出中"
  );

  const statusClass = $derived(
    !estate.bound
      ? "bg-gray-200 dark:bg-zinc-700 text-gray-500 dark:text-gray-400"
      : estate.guildId != null
        ? "bg-blue-100 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400"
        : "bg-emerald-100 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400"
  );

  // 準備中(未バインド)カードの「薄い」見た目はopacityではなく色そのものを変えて表現する。
  // opacity<1はブラウザにオフスクリーン合成レイヤーを強制するため、PhoneFrameのtransform/
  // overflow-hidden/mask等と組み合わさった時にCEF上でクリップが崩れて背景が枠外へにじみ出る
  // 不具合の原因になった疑いがある（実機で報告あり）。同じ見た目を色指定だけで再現する。
  const cardBgClass = $derived(
    estate.bound
      ? "bg-white dark:bg-zinc-900"
      : "bg-gray-50 dark:bg-zinc-900/60"
  );
  const iconWrapClass = $derived(
    estate.bound
      ? "bg-gradient-to-br from-amber-400 to-orange-600"
      : "bg-gray-300 dark:bg-zinc-700"
  );
  const labelClass = $derived(
    estate.bound
      ? "text-gray-900 dark:text-white"
      : "text-gray-400 dark:text-gray-500"
  );
</script>

<button
  type="button"
  class="w-full text-left flex items-center gap-3 p-3.5 rounded-2xl border border-gray-200/60 dark:border-zinc-700/60 {cardBgClass}"
  onclick={estate.bound ? onclick : undefined}
  disabled={!estate.bound}
>
  <div
    class="shrink-0 w-12 h-12 rounded-xl flex items-center justify-center {iconWrapClass}"
  >
    <ion-icon name="home" class="text-white" style="font-size: 26px;"></ion-icon>
  </div>

  <div class="flex-1 min-w-0">
    <p class="font-semibold truncate {labelClass}">
      {estate.label}
    </p>
    <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
      {#if estate.bound}
        ${estate.price?.toLocaleString?.() ?? estate.price}
      {:else}
        座標収集・登録待ち
      {/if}
    </p>
    {#if estate.bound && estate.guildId == null && estate.shop !== "phone"}
      <p class="text-2xs text-gray-400 dark:text-gray-500 mt-0.5">{ESTATE_COPY.osOnly}</p>
    {/if}
  </div>

  <span class="shrink-0 text-2xs font-bold px-2 py-1 rounded-full {statusClass}">
    {statusLabel}
  </span>
</button>
