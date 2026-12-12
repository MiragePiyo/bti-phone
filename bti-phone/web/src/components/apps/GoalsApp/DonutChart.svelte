<script lang="ts">
  // 中心に穴の開いた進捗ドーナツ（中央に%表示）。SVG2周分で描画する。
  let {
    percent = 0,
    size = 160,
    strokeWidth = 14,
    color = "#3b82f6",
    label = "",
  } = $props<{
    percent: number;
    size?: number;
    strokeWidth?: number;
    color?: string;
    label?: string;
  }>();

  const radius = $derived((size - strokeWidth) / 2);
  const circumference = $derived(2 * Math.PI * radius);
  const center = $derived(size / 2);
  const clampedPercent = $derived(Math.max(0, Math.min(100, percent ?? 0)));
  const gradId = `donut-grad-${Math.random().toString(36).slice(2, 9)}`;

  // マウント直後に0%→実値へアニメーションさせるため1フレーム遅らせてセットする
  let animatedPercent = $state(0);
  $effect(() => {
    const target = clampedPercent;
    const raf = requestAnimationFrame(() => {
      animatedPercent = target;
    });
    return () => cancelAnimationFrame(raf);
  });

  const dashOffset = $derived(circumference * (1 - animatedPercent / 100));
  const displayPercent = $derived(Math.round(clampedPercent));
</script>

<div
  class="relative inline-flex items-center justify-center shrink-0"
  style="width: {size}px; height: {size}px;"
>
  <svg width={size} height={size} class="overflow-visible">
    <defs>
      <linearGradient id={gradId} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color={color} />
        <stop offset="100%" stop-color={color} stop-opacity="0.8" />
      </linearGradient>
    </defs>

    <!-- 背景リング -->
    <circle
      cx={center}
      cy={center}
      r={radius}
      fill="none"
      stroke-width={strokeWidth}
      class="stroke-gray-100 dark:stroke-zinc-800"
    />

    <!-- 進捗リング -->
    <circle
      cx={center}
      cy={center}
      r={radius}
      fill="none"
      stroke="url(#{gradId})"
      stroke-width={strokeWidth}
      stroke-linecap="round"
      stroke-dasharray={circumference}
      stroke-dashoffset={dashOffset}
      transform="rotate(-90 {center} {center})"
      style="transition: stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1);"
    />
  </svg>

  <!-- 中心情報 -->
  <div
    class="absolute inset-0 flex flex-col items-center justify-center pointer-events-none px-1"
  >
    <span
      class="font-black text-gray-900 dark:text-white leading-none font-mono tracking-tight"
      style="font-size: {Math.max(size * 0.22, 14)}px;"
    >
      {displayPercent}<span class="text-xs font-bold font-sans ml-0.5 text-gray-400 dark:text-zinc-500">%</span>
    </span>
    {#if label}
      <span
        class="text-gray-500 dark:text-zinc-400 mt-1 text-center font-medium leading-tight"
        style="font-size: {Math.max(size * 0.075, 10)}px;"
      >
        {label}
      </span>
    {/if}
  </div>
</div>
