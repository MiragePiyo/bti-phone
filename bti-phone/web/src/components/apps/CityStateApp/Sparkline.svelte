<script lang="ts">
  // 0.0〜1.0 の系列を折れ線で描く。ライブラリは使わない（外部依存を増やさないため）。
  //
  // 縦軸は常に 0〜1 に固定する。データの最小最大に合わせて伸縮させると、
  // 0.48〜0.52 の揺らぎが画面いっぱいの大波に見えて、指標として読めなくなる。
  let {
    values,
    color = "#0ea5e9",
    height = 56,
  }: { values: number[]; color?: string; height?: number } = $props();

  const W = 100; // viewBox の横幅。実寸は CSS 側で伸縮させる
  const gradId = `spark-grad-${Math.random().toString(36).slice(2, 9)}`;

  let path = $derived.by(() => {
    if (values.length === 0) return "";
    if (values.length === 1) {
      const y = (1 - values[0]) * height;
      return `M 0 ${y} L ${W} ${y}`;
    }
    const step = W / (values.length - 1);
    return values
      .map((v, i) => {
        const y = (1 - Math.min(1, Math.max(0, v))) * height;
        return `${i === 0 ? "M" : "L"} ${(i * step).toFixed(2)} ${y.toFixed(2)}`;
      })
      .join(" ");
  });

  // 塗りつぶし用に下端まで閉じたパス
  let area = $derived(path ? `${path} L ${W} ${height} L 0 ${height} Z` : "");

  // 最新ポイントの座標
  let lastPoint = $derived.by(() => {
    if (values.length === 0) return null;
    const lastVal = values[values.length - 1];
    const y = (1 - Math.min(1, Math.max(0, lastVal))) * height;
    return { x: W, y };
  });
</script>

<svg
  viewBox="0 0 {W} {height}"
  preserveAspectRatio="none"
  class="w-full block overflow-visible"
  style="height: {height}px;"
  aria-hidden="true"
>
  <defs>
    <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color={color} stop-opacity="0.35" />
      <stop offset="100%" stop-color={color} stop-opacity="0.0" />
    </linearGradient>
  </defs>

  <!-- 中央（0.5）の目安線。治安度は 0.5 が平常なので基準が要る -->
  <line
    x1="0"
    y1={height / 2}
    x2={W}
    y2={height / 2}
    stroke="currentColor"
    stroke-width="0.75"
    stroke-dasharray="3 3"
    class="text-gray-300 dark:text-white/20"
  />

  {#if area}
    <!-- グラデーション塗りつぶし -->
    <path d={area} fill="url(#{gradId})" />
    <!-- 折れ線本体 -->
    <path
      d={path}
      fill="none"
      stroke={color}
      stroke-width="2"
      vector-effect="non-scaling-stroke"
      stroke-linejoin="round"
      stroke-linecap="round"
    />
  {/if}

  <!-- 最新の観測点（右端）のハイライト -->
  {#if lastPoint}
    <circle
      cx={lastPoint.x}
      cy={lastPoint.y}
      r="2"
      fill={color}
      class="animate-pulse"
    />
  {/if}
</svg>
