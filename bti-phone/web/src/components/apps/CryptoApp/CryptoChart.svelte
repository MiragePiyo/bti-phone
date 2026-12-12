<script lang="ts">
  interface Props {
    history?: { price: number; timestamp: string }[];
    color?: string; // default indigo-600
    symbol?: string;
  }

  let { history = [], color = "#4f46e5", symbol = "ℬ" }: Props = $props();

  let prices = $derived(history.map((h) => h.price));
  let minPrice = $derived(prices.length > 0 ? Math.min(...prices) : 0);
  let maxPrice = $derived(prices.length > 0 ? Math.max(...prices) : 1000);

  // マージンを持たせる
  let priceDiff = $derived(maxPrice - minPrice);
  let yMin = $derived(Math.max(0, minPrice - priceDiff * 0.12));
  let yMax = $derived(maxPrice + priceDiff * 0.12);
  let yRange = $derived(yMax - yMin === 0 ? 1 : yMax - yMin);

  const width = 300;
  const height = 225;
  // 縦軸が時間（上=最新, 下=過去）、横軸が価格（左=安, 右=高）。
  const padding = { top: 26, right: 46, bottom: 8, left: 6 };
  const plotRight = width - padding.right;

  // データ点座標（index 0 = 最古 → 下, 末尾 = 最新 → 上）
  let points = $derived(
    history.map((item, index) => {
      const x =
        padding.left +
        ((item.price - yMin) / yRange) * (plotRight - padding.left);
      const y =
        padding.top +
        ((history.length - 1 - index) / (history.length - 1 || 1)) *
          (height - padding.top - padding.bottom);
      return { x, y, price: item.price, index };
    }),
  );

  // Catmull-Rom スプラインで滑らかな曲線に変換
  function smoothPath(pts: { x: number; y: number }[]) {
    if (pts.length < 2) return "";
    if (pts.length === 2)
      return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
    let d = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i - 1] || pts[i];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2] || p2;
      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;
      d += ` C ${cp1x} ${cp1y} ${cp2x} ${cp2y} ${p2.x} ${p2.y}`;
    }
    return d;
  }

  let pathData = $derived(smoothPath(points));

  // 塗りつぶし領域：左端 (padding.left) で閉じる
  let areaData = $derived(
    points.length > 0
      ? `${pathData} L ${padding.left} ${points[points.length - 1].y} L ${padding.left} ${points[0].y} Z`
      : "",
  );

  // MAX/MIN の縦線（横軸上の位置）の X 座標
  let xMaxLine = $derived(
    padding.left + ((maxPrice - yMin) / yRange) * (plotRight - padding.left),
  );
  let xMinLine = $derived(
    padding.left + ((minPrice - yMin) / yRange) * (plotRight - padding.left),
  );

  // 最新点
  let latest = $derived(points.length > 0 ? points[points.length - 1] : null);

  // ------- タッチ操作（ドラッグで各時点の価格を表示） -------
  let svgEl: SVGSVGElement | undefined = $state();
  let hoverIndex = $state(-1);
  let active = $state(false);

  function updateHover(clientX: number, clientY: number) {
    if (!svgEl || points.length === 0) return;
    const pt = svgEl.createSVGPoint();
    pt.x = clientX;
    pt.y = clientY;
    const ctm = svgEl.getScreenCTM();
    if (!ctm) return;
    const loc = pt.matrixTransform(ctm.inverse());
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < points.length; i++) {
      const d = Math.abs(points[i].y - loc.y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    hoverIndex = best;
    active = true;
  }

  function onDown(e: PointerEvent) {
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    updateHover(e.clientX, e.clientY);
  }
  function onMove(e: PointerEvent) {
    if (!active) return;
    updateHover(e.clientX, e.clientY);
  }
  function onUp() {
    active = false;
    hoverIndex = -1;
  }

  let hoverPoint = $derived(hoverIndex >= 0 ? points[hoverIndex] : null);
  // 各点は価格更新1回ぶん。間隔は bti-mining/server/main.lua の updateInterval（720秒＝12分）と揃える。
  // ここを直したら向こうも直す（片方だけ変えると表示だけがずれる）。
  const STEP_MINUTES = 12;
  let hoverLabel = $derived.by(() => {
    if (!hoverPoint) return "";
    const stepsAgo = points.length - 1 - hoverPoint.index;
    if (stepsAgo === 0) return "最新";
    const min = stepsAgo * STEP_MINUTES;
    if (min < 60) return `${min}分前`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m === 0 ? `${h}時間前` : `${h}時間${m}分前`;
  });

  // ツールチップ配置（SVG 範囲内にクランプ）
  const tipW = 78;
  const tipH = 34;
  let tipX = $derived(
    hoverPoint ? Math.min(Math.max(hoverPoint.x - tipW / 2, 2), width - tipW - 2) : 0,
  );
  let tipY = $derived(
    hoverPoint ? (hoverPoint.y - tipH - 10 < 0 ? hoverPoint.y + 10 : hoverPoint.y - tipH - 10) : 0,
  );

  function fmtPrice(v: number) {
    return symbol + Math.round(v).toLocaleString();
  }
</script>

<div class="relative w-full">
  {#if history.length < 2}
    <div class="h-[210px] flex items-center justify-center text-xs text-gray-400">
      データが不足しています
    </div>
  {:else}
    <svg
      bind:this={svgEl}
      viewBox="0 0 {width} {height}"
      class="w-full h-[210px] overflow-visible touch-none select-none"
      onpointerdown={onDown}
      onpointermove={onMove}
      onpointerup={onUp}
      onpointerleave={onUp}
      role="presentation"
    >
      <defs>
        <linearGradient id="chartGradient" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stop-color={color} stop-opacity="0.28" />
          <stop offset="100%" stop-color={color} stop-opacity="0.0" />
        </linearGradient>
      </defs>

      <!-- MAX価格の縦線とテキスト -->
      <line
        x1={xMaxLine}
        y1={padding.top}
        x2={xMaxLine}
        y2={height - padding.bottom}
        stroke="currentColor"
        class="text-green-500/25 dark:text-green-500/20"
        stroke-width="1"
        stroke-dasharray="2 3"
      />
      <text
        x={xMaxLine}
        y={padding.top - 9}
        text-anchor="middle"
        class="fill-green-500 dark:fill-green-400 font-mono font-bold text-[12px]"
      >
        {fmtPrice(maxPrice)}
      </text>

      <!-- MIN価格の縦線とテキスト -->
      <line
        x1={xMinLine}
        y1={padding.top}
        x2={xMinLine}
        y2={height - padding.bottom}
        stroke="currentColor"
        class="text-red-500/25 dark:text-red-500/20"
        stroke-width="1"
        stroke-dasharray="2 3"
      />
      <text
        x={xMinLine}
        y={padding.top - 9}
        text-anchor="middle"
        class="fill-red-500 dark:fill-red-400 font-mono font-bold text-[12px]"
      >
        {fmtPrice(minPrice)}
      </text>

      <!-- 時間軸ラベル（右端） -->
      <text
        x={width - padding.right + 6}
        y={padding.top + 4}
        text-anchor="start"
        class="fill-indigo-500 dark:fill-indigo-400 font-bold text-[11px]"
      >
        最新
      </text>
      <text
        x={width - padding.right + 6}
        y={height - padding.bottom - 2}
        text-anchor="start"
        class="fill-gray-400 dark:fill-zinc-500 font-bold text-[11px]"
      >
        過去
      </text>

      <!-- エリア（塗りつぶし） -->
      <path d={areaData} fill="url(#chartGradient)" />

      <!-- ライン -->
      <path
        d={pathData}
        fill="none"
        stroke={color}
        stroke-width="2.5"
        stroke-linecap="round"
        stroke-linejoin="round"
      />

      <!-- データポイント -->
      {#each points as p}
        <circle
          cx={p.x}
          cy={p.y}
          r={hoverIndex === p.index ? 4.5 : 2.6}
          fill={color}
          class="transition-all"
        />
      {/each}

      <!-- 最新点の強調（パルス） -->
      {#if latest && !active}
        <circle cx={latest.x} cy={latest.y} r="5" fill={color} opacity="0.25">
          <animate attributeName="r" values="5;9;5" dur="1.8s" repeatCount="indefinite" />
          <animate attributeName="opacity" values="0.35;0;0.35" dur="1.8s" repeatCount="indefinite" />
        </circle>
        <circle cx={latest.x} cy={latest.y} r="3.5" fill={color} stroke="white" stroke-width="1.5" />
      {/if}

      <!-- タッチ時のクロスヘア & ツールチップ -->
      {#if hoverPoint}
        <line
          x1={padding.left}
          y1={hoverPoint.y}
          x2={plotRight}
          y2={hoverPoint.y}
          stroke={color}
          stroke-width="1"
          stroke-dasharray="3 3"
          opacity="0.5"
        />
        <circle cx={hoverPoint.x} cy={hoverPoint.y} r="5.5" fill={color} stroke="white" stroke-width="2" />
        <g>
          <rect
            x={tipX}
            y={tipY}
            width={tipW}
            height={tipH}
            rx="8"
            class="fill-zinc-900/95 dark:fill-zinc-100/95"
          />
          <text
            x={tipX + tipW / 2}
            y={tipY + 15}
            text-anchor="middle"
            class="fill-white dark:fill-zinc-900 font-mono font-bold text-[12px]"
          >
            {fmtPrice(hoverPoint.price)}
          </text>
          <text
            x={tipX + tipW / 2}
            y={tipY + 27}
            text-anchor="middle"
            class="fill-zinc-400 dark:fill-zinc-500 font-semibold text-[9px]"
          >
            {hoverLabel}
          </text>
        </g>
      {/if}
    </svg>
    <div class="text-center text-[10px] text-gray-400 dark:text-zinc-600 font-semibold -mt-1">
      ← 安値　グラフをなぞって価格を確認　高値 →
    </div>
  {/if}
</div>
