<script lang="ts">
  import Sparkline from "./Sparkline.svelte";

  let {
    title,
    caption,
    value,
    target = null,
    history,
    color,
    icon = "",
    /** 0.5 を平常とする指標（治安度）か。false なら 0 が下限＝静止 */
    centered = false,
  }: {
    title: string;
    caption: string;
    value: number;
    target?: number | null;
    history: number[];
    color: string;
    icon?: string;
    centered?: boolean;
  } = $props();

  let pct = $derived(Math.round(Math.min(1, Math.max(0, value)) * 100));

  // 目標値との差。平滑化しているので「今どちらへ向かっているか」がこれで分かる
  let drift = $derived(target === null ? 0 : target - value);
  let driftTrend = $derived.by(() => {
    if (target === null) return "flat";
    if (Math.abs(drift) < 0.005) return "flat";
    return drift > 0 ? "up" : "down";
  });
  let driftLabel = $derived.by(() => {
    if (target === null) return "";
    if (Math.abs(drift) < 0.005) return "横ばい";
    return drift > 0
      ? `上昇中 (目標 ${Math.round(target * 100)})`
      : `低下中 (目標 ${Math.round(target * 100)})`;
  });

  // 治安度だけは「高い＝良い」ではなく「0.5が平常」なので、文言を変える
  let level = $derived.by(() => {
    if (centered) {
      if (value >= 0.7) return "落ち着いている";
      if (value >= 0.55) return "やや平穏";
      if (value > 0.45) return "平常";
      if (value > 0.3) return "やや不穏";
      return "荒れている";
    }
    if (value >= 0.7) return "活発";
    if (value >= 0.4) return "並";
    if (value > 0.15) return "低調";
    return "ほぼ動きなし";
  });

  // 自動アイコン判定
  let computedIcon = $derived.by(() => {
    if (icon) return icon;
    if (centered) return "shield-checkmark";
    if (color === "#0ea5e9") return "trending-up";
    return "moon";
  });
</script>

<div
  class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 relative overflow-hidden space-y-3"
>
  <!-- 背景ウォーターマークアイコン -->
  <div
    class="absolute -right-4 -bottom-4 opacity-[0.04] dark:opacity-[0.07] pointer-events-none text-gray-900 dark:text-white"
  >
    <ion-icon name={computedIcon} style="font-size: 130px;"></ion-icon>
  </div>

  <!-- ヘッダー行 -->
  <div class="flex items-start justify-between gap-3 relative z-10">
    <div class="flex items-start gap-3 min-w-0">
      <div
        class="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 shadow-sm"
        style="background-color: {color}18; color: {color};"
      >
        <ion-icon name={computedIcon} style="font-size: 20px;"></ion-icon>
      </div>
      <div class="min-w-0 pt-0.5">
        <h3 class="text-base font-bold text-gray-900 dark:text-white tracking-tight truncate">
          {title}
        </h3>
        <p class="text-[11px] text-gray-500 dark:text-zinc-400 line-clamp-1 leading-snug">
          {caption}
        </p>
      </div>
    </div>

    <!-- スコア & レベルバッジ -->
    <div class="text-right shrink-0">
      <div class="text-3xl font-black font-mono tracking-tight leading-none" style="color: {color};">
        {pct}
      </div>
      <span
        class="inline-block mt-1 text-2xs font-bold px-2 py-0.5 rounded-full"
        style="background-color: {color}18; color: {color};"
      >
        {level}
      </span>
    </div>
  </div>

  <!-- プログレスバー -->
  <div class="space-y-1 relative z-10 pt-1">
    <div class="relative h-2 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden">
      <div
        class="h-full rounded-full transition-all duration-500"
        style="width: {pct}%; background-color: {color};"
      ></div>
      {#if centered}
        <!-- 50%の平常線マーカー -->
        <div
          class="absolute top-0 bottom-0 left-1/2 w-0.5 bg-gray-400/50 dark:bg-white/30 -translate-x-1/2 z-10"
        ></div>
      {/if}
    </div>
    {#if centered}
      <div class="flex justify-between text-[9px] font-semibold text-gray-400 dark:text-zinc-500 px-0.5">
        <span>0</span>
        <span class="text-gray-500 dark:text-zinc-400 font-bold">平常 (50)</span>
        <span>100</span>
      </div>
    {/if}
  </div>

  <!-- スパークライン推移チャート -->
  <div class="pt-0.5 relative z-10">
    <Sparkline values={history} {color} height={48} />
  </div>

  <!-- トレンド・ドリフト方向 -->
  {#if driftLabel}
    <div
      class="flex items-center justify-between text-[11px] text-gray-500 dark:text-zinc-400 pt-1 border-t border-gray-100 dark:border-zinc-800/80 relative z-10"
    >
      <span class="flex items-center gap-1">
        <ion-icon
          name={driftTrend === "up"
            ? "trending-up"
            : driftTrend === "down"
              ? "trending-down"
              : "remove"}
          class={driftTrend === "up"
            ? "text-emerald-500"
            : driftTrend === "down"
              ? "text-rose-500"
              : "text-gray-400"}
        ></ion-icon>
        <span>推移トレンド</span>
      </span>
      <span class="font-semibold tabular-nums text-gray-700 dark:text-zinc-300">
        {driftLabel}
      </span>
    </div>
  {/if}
</div>
