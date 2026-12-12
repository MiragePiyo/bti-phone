<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { fly, fade } from "svelte/transition";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import CryptoChart from "./CryptoChart.svelte";
  import {
    Page,
    Navbar,
    Button,
    List,
    ListInput,
    Segmented,
    SegmentedButton,
    Tabbar,
    ToolbarPane,
    TabbarLink,
  } from "konsta/svelte";

  type CoinKey = "waho" | "hokkyoku" | "dainagon";
  const COINS: CoinKey[] = ["waho", "hokkyoku", "dainagon"];

  // 一度の取引・交換で許容する最大値（サーバー側の上限 1e9 と整合させ桁溢れを防ぐ）
  const MAX_AMOUNT = 999_999_999;
  const MAX_INPUT_LEN = 9;

  // 残り時間のカウントダウン
  let secondsRemaining = $state(300);
  let timerInterval: any;

  let activeTab: "currencies" | "exchange" = $state("currencies");
  let selectedCoin: CoinKey = $state("waho");

  // ローディングとエラー
  let loading = $state(true);
  let errorMsg = $state("");

  // プレイヤー残高情報
  let balances = $state({ crypto: 0, bank: 0 });

  // ポートフォリオ情報 (所持枚数・平均取得単価)
  let portfolio: Record<CoinKey, { amount: number; avgPrice: number }> = $state(
    {
      waho: { amount: 0, avgPrice: 0 },
      hokkyoku: { amount: 0, avgPrice: 0 },
      dainagon: { amount: 0, avgPrice: 0 },
    },
  );

  // 価格履歴
  let priceHistories: Record<string, { price: number; timestamp: string }[]> =
    $state({ waho: [], hokkyoku: [], dainagon: [] });

  // トレード入力
  let tradeAmount = $state("");
  let tradeLoading = $state(false);
  let tradeResult: { success: boolean; message: string } | null = $state(null);

  // 為替入力
  let exchangeAmount = $state("");
  let exchangeDirection: "bankToCrypto" | "cryptoToBank" =
    $state("bankToCrypto");
  let exchangeLoading = $state(false);
  let exchangeResult: { success: boolean; message: string } | null =
    $state(null);

  // 銘柄詳細の定義
  const coinsConfig: Record<
    CoinKey,
    {
      name: string;
      symbol: string;
      volatility: string;
      color: string;
      emoji: string;
      desc: string;
    }
  > = {
    waho: {
      name: "わほー",
      symbol: "WAHO",
      volatility: "High (30%)",
      color: "#8B5CF6",
      emoji: "🚀",
      desc: "ハイリスク・ハイリターン。超高確率で大暴落または急上昇するスリルあふれる銘柄。",
    },
    hokkyoku: {
      name: "とにかく北極",
      symbol: "NORTH",
      volatility: "Medium (15%)",
      color: "#0EA5E9",
      emoji: "🐧",
      desc: "ミドルリスク。激しすぎず、かといって退屈もしない中堅の仮想通貨。",
    },
    dainagon: {
      name: "大納言小豆",
      symbol: "AZUKI",
      volatility: "Low (5%)",
      color: "#10B981",
      emoji: "🫘",
      desc: "ローリスク・ローリターン。堅実に少しずつの成長を見込める安定の銘柄。",
    },
  };

  // ------- 数値フォーマットユーティリティ -------
  function fmt(v: number, opts?: Intl.NumberFormatOptions) {
    return (Number.isFinite(v) ? v : 0).toLocaleString("en-US", opts);
  }
  function formatMoney(v: number) {
    return "$" + fmt(v, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function formatCrypto(v: number) {
    return "ℬ" + fmt(v, { minimumFractionDigits: 0, maximumFractionDigits: 2 });
  }
  function formatSigned(v: number, symbol: "ℬ" | "$" = "ℬ") {
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    return (
      sign +
      symbol +
      fmt(Math.abs(v), { minimumFractionDigits: 0, maximumFractionDigits: 2 })
    );
  }
  function formatPercent(v: number) {
    const sign = v > 0 ? "+" : v < 0 ? "−" : "";
    return (
      sign +
      fmt(Math.abs(v), { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
      "%"
    );
  }
  // 整数入力のサニタイズ（数字のみ・先頭ゼロ除去・桁数上限）
  function sanitizeInt(v: unknown): string {
    let s = String(v ?? "")
      .replace(/[^\d]/g, "")
      .replace(/^0+(?=\d)/, "");
    if (s.length > MAX_INPUT_LEN) s = s.slice(0, MAX_INPUT_LEN);
    return s;
  }

  function getLatestPrice(coin: CoinKey, histories: typeof priceHistories) {
    const history = histories[coin];
    if (history && history.length > 0) return history[history.length - 1].price;
    return 1000;
  }

  function getPriceChangePercent(
    coin: CoinKey,
    histories: typeof priceHistories,
  ) {
    const history = histories[coin];
    if (!history || history.length < 2) return { percent: 0, isUp: true };
    const latest = history[history.length - 1].price;
    const previous = history[history.length - 2].price;
    const diff = latest - previous;
    return { percent: Math.abs((diff / previous) * 100), isUp: diff >= 0 };
  }

  async function fetchAllPrices() {
    const [waho, hokkyoku, dainagon] = await Promise.all(
      COINS.map((c) =>
        fetchNui<{ price: number; timestamp: string }[]>("getCryptoPrices", {
          coinName: c,
          limit: 20,
        }),
      ),
    );
    // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
    return {
      waho: Array.isArray(waho) ? waho : [],
      hokkyoku: Array.isArray(hokkyoku) ? hokkyoku : [],
      dainagon: Array.isArray(dainagon) ? dainagon : [],
    };
  }

  async function loadData() {
    loading = true;
    errorMsg = "";
    try {
      const [prices, userPortfolio, userBalances] = await Promise.all([
        fetchAllPrices(),
        fetchNui<any>("getCryptoPortfolio"),
        fetchNui<{ crypto: number; bank: number }>("getCryptoBalance"),
      ]);

      priceHistories = prices;
      portfolio = normalizePortfolio(userPortfolio);
      balances = userBalances || { crypto: 0, bank: 0 };

      await syncTimer();
    } catch (err) {
      console.error("Failed to load crypto data:", err);
      errorMsg = "データの読み込みに失敗しました。";
    } finally {
      loading = false;
    }
  }

  function normalizePortfolio(raw: any): typeof portfolio {
    const out = {
      waho: { amount: 0, avgPrice: 0 },
      hokkyoku: { amount: 0, avgPrice: 0 },
      dainagon: { amount: 0, avgPrice: 0 },
    };
    if (raw) {
      for (const c of COINS) {
        const v = raw[c];
        if (typeof v === "number") out[c] = { amount: v, avgPrice: 0 };
        else if (v)
          out[c] = { amount: v.amount || 0, avgPrice: v.avgPrice || 0 };
      }
    }
    return out;
  }

  async function loadPricesOnly() {
    try {
      priceHistories = await fetchAllPrices();
    } catch (err) {
      console.error("Failed to load prices only:", err);
    }
  }

  async function refreshBalances() {
    try {
      const [userPortfolio, userBalances] = await Promise.all([
        fetchNui<any>("getCryptoPortfolio"),
        fetchNui<{ crypto: number; bank: number }>("getCryptoBalance"),
      ]);
      portfolio = normalizePortfolio(userPortfolio);
      balances = userBalances || balances;
    } catch (err) {
      console.error("Failed to refresh balances:", err);
    }
  }

  function buildTradeMessage(d: any): string {
    const name = coinsConfig[d.coin as CoinKey]?.name ?? d.coin;
    if (d.action === "buy") {
      return `${name} を ${fmt(d.amount)}枚 購入しました（単価 ${formatCrypto(d.price)} ／ 合計 ${formatCrypto(d.total)}）`;
    }
    const realized =
      typeof d.realized === "number"
        ? `　実現損益 ${formatSigned(d.realized)}`
        : "";
    return `${name} を ${fmt(d.amount)}枚 売却しました（受取 ${formatCrypto(d.total)}${realized}）`;
  }

  async function handleTrade(action: "buy" | "sell") {
    const val = Math.floor(Number(tradeAmount) || 0);
    if (!tradeAmount || val <= 0) {
      tradeResult = {
        success: false,
        message: "数量は1以上の整数で入力してください。",
      };
      return;
    }
    tradeLoading = true;
    tradeResult = null;

    try {
      const res = await fetchNui<{ success: boolean; data: any }>(
        "tradeCrypto",
        {
          coinName: selectedCoin,
          amount: val,
          action,
        },
      );
      if (res && res.success) {
        tradeResult = { success: true, message: buildTradeMessage(res.data) };
        tradeAmount = "";
        await refreshBalances();
      } else {
        tradeResult = {
          success: false,
          message: res?.data?.message || "取引リクエストに失敗しました。",
        };
      }
    } catch (err) {
      tradeResult = {
        success: false,
        message: "取引リクエストに失敗しました。",
      };
    } finally {
      tradeLoading = false;
    }
  }

  function buildExchangeMessage(d: any): string {
    if (d.direction === "bankToCrypto") {
      return `銀行口座から ${formatMoney(d.amount)} を仮想通貨ウォレットにチャージしました。`;
    }
    return `仮想通貨ウォレットから ${formatCrypto(d.amount)} を銀行口座に換金しました。`;
  }

  async function handleExchange() {
    const val = Math.floor(Number(exchangeAmount) || 0);
    if (val <= 0) {
      exchangeResult = {
        success: false,
        message: "金額は1以上の整数で入力してください。",
      };
      return;
    }
    if (val > exchangeAvailable) {
      exchangeResult = { success: false, message: "残高が不足しています。" };
      return;
    }
    exchangeLoading = true;
    exchangeResult = null;

    try {
      const res = await fetchNui<{ success: boolean; data: any }>(
        "exchangeCrypto",
        {
          amount: val,
          direction: exchangeDirection,
        },
      );
      if (res && res.success) {
        exchangeResult = {
          success: true,
          message: buildExchangeMessage(res.data),
        };
        exchangeAmount = "";
        await refreshBalances();
      } else {
        exchangeResult = {
          success: false,
          message: res?.data?.message || "為替リクエストに失敗しました。",
        };
      }
    } catch (err) {
      exchangeResult = {
        success: false,
        message: "為替リクエストに失敗しました。",
      };
    } finally {
      exchangeLoading = false;
    }
  }

  async function syncTimer() {
    try {
      const secs = await fetchNui<number>("getCryptoTimer");
      const validSecs = typeof secs === "number" ? secs : 300;
      if (validSecs <= 0) {
        startTimer(300);
        loadPricesOnly();
      } else {
        startTimer(validSecs);
      }
    } catch (err) {
      console.error("Failed to sync crypto timer:", err);
    }
  }

  function startTimer(secs: number) {
    if (timerInterval) clearInterval(timerInterval);
    secondsRemaining = secs;
    timerInterval = setInterval(() => {
      if (secondsRemaining > 0) secondsRemaining -= 1;
      else {
        clearInterval(timerInterval);
        syncTimer();
      }
    }, 1000);
  }

  useNuiEvent("cryptoPricesUpdated", () => {
    startTimer(300);
    loadPricesOnly();
    refreshBalances();
  });

  function formatTime(seconds: number) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  }

  onMount(() => loadData());
  onDestroy(() => {
    if (timerInterval) clearInterval(timerInterval);
  });

  function selectCoin(key: CoinKey) {
    selectedCoin = key;
    tradeResult = null;
    tradeAmount = "";
  }

  // 入力ハンドラ（整数サニタイズ）
  // サニタイズ結果が前回と同値だと再描画が走らず不正文字がDOMに残るため、
  // input要素の value も直接書き換えて確実に同期する。
  function onTradeInput(e: Event) {
    const el = e.target as HTMLInputElement;
    const clean = sanitizeInt(el.value);
    el.value = clean;
    tradeAmount = clean;
  }
  function onExchangeInput(e: Event) {
    const el = e.target as HTMLInputElement;
    let clean = sanitizeInt(el.value);
    // 利用可能残高を超える入力はその場でクランプ（桁溢れ・UI崩壊防止）
    const cap = Math.min(exchangeAvailable, MAX_AMOUNT);
    if (clean !== "" && Number(clean) > cap)
      clean = String(Math.max(0, Math.floor(cap)));
    el.value = clean;
    exchangeAmount = clean;
    exchangeResult = null;
  }

  // ------- 派生値 -------
  let currentPrice = $derived(getLatestPrice(selectedCoin, priceHistories));
  let currentHolding = $derived(portfolio[selectedCoin]?.amount || 0);
  let currentAvg = $derived(portfolio[selectedCoin]?.avgPrice || 0);
  let currentValuation = $derived(currentHolding * currentPrice);
  let currentCost = $derived(currentHolding * currentAvg);
  let currentPL = $derived(currentValuation - currentCost);
  let currentPLPercent = $derived(
    currentAvg > 0 ? ((currentPrice - currentAvg) / currentAvg) * 100 : 0,
  );
  let hasPosition = $derived(currentHolding > 0 && currentAvg > 0);

  let priceChangeData = $derived(
    getPriceChangePercent(selectedCoin, priceHistories),
  );

  // トレードプレビュー
  let tradeQty = $derived(Math.floor(Number(tradeAmount) || 0));
  let estimatedCost = $derived(tradeQty * currentPrice);
  let cryptoCash = $derived(balances.crypto || 0);
  let maxBuy = $derived(
    currentPrice > 0
      ? Math.min(Math.floor(cryptoCash / currentPrice), MAX_AMOUNT)
      : 0,
  );
  let canAfford = $derived(estimatedCost <= cryptoCash);
  let canSell = $derived(tradeQty > 0 && currentHolding >= tradeQty);

  // ポートフォリオ全体サマリー
  let latestPrices = $derived({
    waho: getLatestPrice("waho", priceHistories),
    hokkyoku: getLatestPrice("hokkyoku", priceHistories),
    dainagon: getLatestPrice("dainagon", priceHistories),
  });
  let totalValuation = $derived(
    COINS.reduce((s, c) => s + portfolio[c].amount * latestPrices[c], 0),
  );
  let totalCost = $derived(
    COINS.reduce((s, c) => s + portfolio[c].amount * portfolio[c].avgPrice, 0),
  );
  let totalPL = $derived(totalValuation - totalCost);
  let totalPLPercent = $derived(
    totalCost > 0 ? (totalPL / totalCost) * 100 : 0,
  );
  let hasHoldings = $derived(COINS.some((c) => portfolio[c].amount > 0));

  // チャート統計（表示ウィンドウ内）
  let windowPrices = $derived(
    (priceHistories[selectedCoin] || []).map((h) => h.price),
  );
  let windowHigh = $derived(
    windowPrices.length ? Math.max(...windowPrices) : 0,
  );
  let windowLow = $derived(windowPrices.length ? Math.min(...windowPrices) : 0);
  let windowChange = $derived(
    windowPrices.length >= 2 && windowPrices[0] > 0
      ? ((windowPrices[windowPrices.length - 1] - windowPrices[0]) /
          windowPrices[0]) *
          100
      : 0,
  );

  // 為替
  let exchangeQty = $derived(Math.floor(Number(exchangeAmount) || 0));
  let exchangeAvailable = $derived(
    exchangeDirection === "bankToCrypto"
      ? balances.bank || 0
      : balances.crypto || 0,
  );
  let exchangeOver = $derived(exchangeQty > exchangeAvailable);

  function setExchangeMax() {
    const cap = Math.min(exchangeAvailable, MAX_AMOUNT);
    exchangeAmount = String(Math.max(0, Math.floor(cap)));
    exchangeResult = null;
  }
</script>

<!-- fixed 要素(Tabbar等)の containing block を、スマホの実際の表示可能領域(画面領域と同サイズ)に
     限定するラッパー。transform を持たせることで子孫の position:fixed はこの要素基準で配置される
     ようになり、ベゼル込みの携帯グラフィック全体まで配置がはみ出したり、影がベゼル部分まで透けて
     見える問題を防ぐ。※ position:absolute だと「見た目の画面下端」ではなく祖先のスクロール可能
     領域の下端にアンカーされてしまい、コンテンツが長いタブでTabbarがスクロールされてしまうため、
     必ず fixed を使うこと。 -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
>
  <Navbar title="仮想通貨" class="pt-12 sticky pb-2" />

  {#if loading}
    <div class="flex-1 flex items-center justify-center">
      <div
        class="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if errorMsg}
    <div
      class="flex-1 flex flex-col items-center justify-center p-6 text-center"
    >
      <ion-icon
        name="alert-circle-outline"
        style="font-size: 48px;"
        class="text-red-500"
      ></ion-icon>
      <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">{errorMsg}</p>
      <Button
        large
        rounded
        class="mt-4 bg-indigo-600 font-bold"
        onclick={loadData}
      >
        再試行
      </Button>
    </div>
  {:else}
    <div class="flex-1 overflow-y-auto no-scrollbar px-3 pt-1 pb-28 space-y-3">
      {#if activeTab === "currencies"}
        {#snippet updateTimerBadge()}
          <span
            class="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-zinc-400 bg-white/70 dark:bg-zinc-900/70 backdrop-blur px-3 py-1 rounded-full border border-black/5 dark:border-white/5"
          >
            <ion-icon name="time-outline" class="text-indigo-500 text-sm"
            ></ion-icon>
            <span>次回更新まで</span>
            <strong class="font-mono tabular-nums text-gray-900 dark:text-white">
              {formatTime(secondsRemaining)}
            </strong>
          </span>
        {/snippet}

        {#if !hasHoldings}
          <!-- 保有資産がない間も更新タイマーは常時表示する -->
          <div class="flex justify-end">
            {@render updateTimerBadge()}
          </div>
        {/if}

        <!-- ポートフォリオ サマリー -->
        {#if hasHoldings}
          <div
            in:fade={{ duration: 200 }}
            class="rounded-3xl p-4 text-white shadow-lg relative overflow-hidden bg-gradient-to-br {totalPL >=
            0
              ? 'from-indigo-500 via-indigo-600 to-purple-700'
              : 'from-rose-500 via-rose-600 to-red-700'}"
          >

            <div
              class="absolute right-[-16px] top-[-16px] opacity-15 pointer-events-none"
            >
              <ion-icon name="pie-chart" style="font-size: 110px;"></ion-icon>
            </div>
            <div class="flex items-center justify-between gap-2">
              <span
                class="text-[10px] font-bold uppercase tracking-wider text-white/70"
              >
                ポートフォリオ総評価額
              </span>
              {@render updateTimerBadge()}
            </div>
            <div
              class="text-3xl font-black font-mono tracking-tight mt-0.5 break-all"
            >
              {formatCrypto(totalValuation)}
            </div>
            <div class="flex items-center gap-3 mt-2 text-xs font-bold">
              <span
                class="flex items-center gap-1 px-2 py-1 rounded-lg bg-black/20 backdrop-blur"
              >
                <ion-icon name={totalPL >= 0 ? "trending-up" : "trending-down"}
                ></ion-icon>
                {formatSigned(totalPL)}
              </span>
              <span
                class="px-2 py-1 rounded-lg bg-black/20 backdrop-blur tabular-nums"
              >
                {formatPercent(totalPLPercent)}
              </span>
              <span class="ml-auto text-white/60 text-[10px] font-semibold">
                取得 {formatCrypto(totalCost)}
              </span>
            </div>
          </div>
        {/if}

        <!-- 銘柄セレクタ -->
        <Segmented strong rounded class="my-0">
          {#each COINS as key}
            <SegmentedButton
              active={selectedCoin === key}
              onclick={() => selectCoin(key)}
            >
              <span class="text-[13px] whitespace-nowrap"
                >{coinsConfig[key].name}</span
              >
            </SegmentedButton>
          {/each}
        </Segmented>

        <!-- 銘柄ヘッダー -->
        <div
          class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 space-y-4 mt-4"
        >
          <div class="flex justify-between items-start">
            <div>
              <div class="flex items-center gap-2">
                <span class="text-xl">{coinsConfig[selectedCoin].emoji}</span>
                <span class="font-bold text-lg"
                  >{coinsConfig[selectedCoin].name}</span
                >
                <span
                  class="text-[10px] px-2 py-0.5 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-400 font-bold tracking-wider"
                >
                  {coinsConfig[selectedCoin].symbol}
                </span>
              </div>
              <div class="flex items-baseline gap-2 mt-1.5">
                <span
                  class="text-3xl font-black font-mono tracking-tight break-all"
                >
                  {formatCrypto(currentPrice)}
                </span>
                <span
                  class="text-xs font-bold flex items-center {priceChangeData.isUp
                    ? 'text-green-500'
                    : 'text-red-500'}"
                >
                  <ion-icon
                    name={priceChangeData.isUp ? "arrow-up" : "arrow-down"}
                    class="mr-0.5"
                  ></ion-icon>
                  {fmt(priceChangeData.percent, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })}%
                </span>
              </div>
            </div>
            <span
              class="text-[10px] font-bold px-2 py-1 rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-500 dark:text-zinc-400"
            >
              変動 {coinsConfig[selectedCoin].volatility}
            </span>
          </div>

          <!-- 保有ポジション -->
          <div
            class="grid grid-cols-2 gap-3 border-t border-gray-100 dark:border-zinc-800 pt-3"
          >
            <div>
              <span
                class="text-[10px] text-gray-400 dark:text-zinc-500 font-bold block uppercase tracking-wider"
              >
                保有数
              </span>
              <span class="text-lg font-bold font-mono">
                {fmt(currentHolding)}
                <span class="text-xs text-gray-400"
                  >{coinsConfig[selectedCoin].symbol}</span
                >
              </span>
            </div>
            <div class="text-right">
              <span
                class="text-[10px] text-gray-400 dark:text-zinc-500 font-bold block uppercase tracking-wider"
              >
                評価額
              </span>
              <span
                class="text-lg font-bold font-mono text-indigo-600 dark:text-indigo-400 break-all"
              >
                {formatCrypto(currentValuation)}
              </span>
            </div>
            {#if hasPosition}
              <div>
                <span
                  class="text-[10px] text-gray-400 dark:text-zinc-500 font-bold block uppercase tracking-wider"
                >
                  平均取得
                </span>
                <span
                  class="text-sm font-semibold font-mono text-gray-600 dark:text-zinc-300"
                >
                  {formatCrypto(currentAvg)}
                </span>
              </div>
              <div class="text-right">
                <span
                  class="text-[10px] text-gray-400 dark:text-zinc-500 font-bold block uppercase tracking-wider"
                >
                  含み損益
                </span>
                <span
                  class="text-sm font-bold font-mono {currentPL >= 0
                    ? 'text-green-500'
                    : 'text-red-500'}"
                >
                  {formatSigned(currentPL)} ({formatPercent(currentPLPercent)})
                </span>
              </div>
            {/if}
          </div>
        </div>

        <!-- 取引 -->
        <div
          class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 space-y-3"
        >
          <!-- 資金・保有 -->
          <div class="flex items-center justify-between text-xs">
            <div
              class="flex items-center gap-1.5 text-gray-500 dark:text-zinc-400"
            >
              <ion-icon name="wallet-outline" class="text-indigo-500"
              ></ion-icon>
              <span class="font-semibold">利用可能</span>
              <span
                class="font-mono font-bold text-gray-900 dark:text-white break-all"
              >
                {formatCrypto(cryptoCash)}
              </span>
            </div>
            <div class="text-gray-400 dark:text-zinc-500 font-semibold">
              保有 <span class="font-mono text-gray-700 dark:text-zinc-200"
                >{fmt(currentHolding)}</span
              > 枚
            </div>
          </div>

          <List inset class="my-0 mb-1 ">
            <ListInput
              label="取引数量 (枚)"
              id="tradeAmountInput"
              type="text"
              inputmode="numeric"
              maxlength={MAX_INPUT_LEN}
              placeholder="取引する数量を入力"
              value={tradeAmount}
              oninput={onTradeInput}
            />
          </List>

          <!-- クイック入力チップ -->
          <div class="flex flex-wrap gap-2">
            <button
              class="quick-chip"
              disabled={maxBuy <= 0}
              onclick={() => (tradeAmount = String(Math.floor(maxBuy * 0.25)))}
              >¼ 買付</button
            >
            <button
              class="quick-chip"
              disabled={maxBuy <= 0}
              onclick={() => (tradeAmount = String(Math.floor(maxBuy * 0.5)))}
              >½ 買付</button
            >
            <button
              class="quick-chip"
              disabled={maxBuy <= 0}
              onclick={() => (tradeAmount = String(maxBuy))}>最大買付</button
            >
            {#if currentHolding > 0}
              <button
                class="quick-chip quick-chip-sell"
                onclick={() => (tradeAmount = String(currentHolding))}
                >全部売却</button
              >
            {/if}
          </div>

          <!-- 取引プレビュー -->
          {#if tradeQty > 0}
            <div
              in:fade={{ duration: 150 }}
              class="rounded-2xl bg-gray-50 dark:bg-zinc-800/50 border border-gray-100 dark:border-zinc-800 p-3 space-y-1.5"
            >
              <div class="flex justify-between text-xs">
                <span class="text-gray-500 dark:text-zinc-400 font-semibold"
                  >単価</span
                >
                <span class="font-mono font-semibold"
                  >{formatCrypto(currentPrice)}</span
                >
              </div>
              <div class="flex justify-between text-xs">
                <span class="text-gray-500 dark:text-zinc-400 font-semibold"
                  >数量</span
                >
                <span class="font-mono font-semibold">{fmt(tradeQty)} 枚</span>
              </div>
              <div
                class="flex justify-between items-baseline border-t border-dashed border-gray-200 dark:border-zinc-700 pt-1.5"
              >
                <span class="text-gray-600 dark:text-zinc-300 font-bold text-xs"
                  >概算取引額</span
                >
                <span
                  class="font-mono font-black text-lg text-indigo-600 dark:text-indigo-400 break-all"
                >
                  {formatCrypto(estimatedCost)}
                </span>
              </div>
              {#if !canAfford}
                <div
                  class="flex items-center gap-1 text-[11px] text-red-500 font-bold pt-0.5"
                >
                  <ion-icon name="alert-circle"></ion-icon>
                  資金不足（不足 {formatCrypto(estimatedCost - cryptoCash)}）
                </div>
              {/if}
            </div>
          {/if}

          <!-- 売買ボタン -->
          <div class="flex gap-3">
            <Button
              large
              rounded
              onclick={() => handleTrade("buy")}
              disabled={tradeLoading || tradeQty <= 0 || !canAfford}
              class="flex-1 bg-indigo-600 disabled:opacity-40 disabled:bg-gray-300 dark:disabled:bg-zinc-800 text-white font-bold"
            >
              {#if tradeLoading}
                <div
                  class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
                ></div>
              {:else}
                <div class="flex items-center gap-1">
                  <ion-icon name="trending-up-outline"></ion-icon><span
                    >買い</span
                  >
                </div>
              {/if}
            </Button>
            <Button
              large
              rounded
              onclick={() => handleTrade("sell")}
              disabled={tradeLoading || !canSell}
              class="flex-1 bg-zinc-800 disabled:opacity-40 disabled:bg-gray-300 dark:disabled:bg-zinc-800 text-white font-bold border border-zinc-700/50"
            >
              {#if tradeLoading}
                <div
                  class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
                ></div>
              {:else}
                <div class="flex items-center gap-1">
                  <ion-icon name="trending-down-outline"></ion-icon><span
                    >売り</span
                  >
                </div>
              {/if}
            </Button>
          </div>

          {#if tradeResult}
            <div
              in:fly={{ y: 8, duration: 200 }}
              class="p-3 rounded-2xl border flex items-start gap-2.5 text-xs font-semibold leading-relaxed {tradeResult.success
                ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400'
                : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400'}"
            >
              <ion-icon
                name={tradeResult.success ? "checkmark-circle" : "alert-circle"}
                class="text-lg mt-0.5 flex-shrink-0"
              ></ion-icon>
              <div>{tradeResult.message}</div>
            </div>
          {/if}
        </div>

        <!-- チャート & 概要 -->
        <div
          class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 space-y-3"
        >
          <!-- 統計バッジ -->
          <div class="grid grid-cols-3 gap-2">
            <div
              class="rounded-xl bg-gray-50 dark:bg-zinc-800/50 p-2 text-center"
            >
              <div
                class="text-[10px] text-gray-400 font-bold uppercase tracking-wider"
              >
                高値
              </div>
              <div class="text-xs font-mono font-bold text-green-500 break-all">
                {formatCrypto(windowHigh)}
              </div>
            </div>
            <div
              class="rounded-xl bg-gray-50 dark:bg-zinc-800/50 p-2 text-center"
            >
              <div
                class="text-[10px] text-gray-400 font-bold uppercase tracking-wider"
              >
                安値
              </div>
              <div class="text-xs font-mono font-bold text-red-500 break-all">
                {formatCrypto(windowLow)}
              </div>
            </div>
            <div
              class="rounded-xl bg-gray-50 dark:bg-zinc-800/50 p-2 text-center"
            >
              <div
                class="text-[10px] text-gray-400 font-bold uppercase tracking-wider"
              >
                期間騰落
              </div>
              <div
                class="text-xs font-mono font-bold tabular-nums {windowChange >=
                0
                  ? 'text-green-500'
                  : 'text-red-500'}"
              >
                {formatPercent(windowChange)}
              </div>
            </div>
          </div>

          <CryptoChart
            history={priceHistories[selectedCoin]}
            color={coinsConfig[selectedCoin].color}
          />

          <p
            class="text-xs text-gray-500 dark:text-zinc-400 leading-relaxed font-medium border-t border-gray-100 dark:border-zinc-800/50 pt-3"
          >
            {coinsConfig[selectedCoin].desc}
          </p>
        </div>
      {:else if activeTab === "exchange"}
        <!-- 残高カード -->
        <div
          class="bg-gradient-to-br from-zinc-800 to-zinc-950 dark:from-zinc-900 dark:to-black rounded-3xl p-5 text-white shadow-md border border-zinc-700/30 flex justify-between items-center relative overflow-hidden"
        >
          <div
            class="absolute right-[-10px] bottom-[-20px] opacity-10 pointer-events-none"
          >
            <ion-icon name="wallet" style="font-size: 100px;"></ion-icon>
          </div>
          <div class="min-w-0">
            <span
              class="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block"
            >
              仮想通貨資金 (Crypto Cash)
            </span>
            <span
              class="text-2xl font-bold font-mono tracking-tight text-indigo-400 break-all"
            >
              {formatCrypto(balances.crypto)}
            </span>
          </div>
          <div class="text-right min-w-0 pl-3">
            <span
              class="text-[10px] text-zinc-400 font-bold uppercase tracking-wider block"
            >
              Bank Balance
            </span>
            <span
              class="text-sm font-semibold font-mono tracking-tight text-zinc-300 break-all"
            >
              {formatMoney(balances.bank)}
            </span>
          </div>
        </div>

        <div
          class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 space-y-5"
        >
          <div>
            <span
              class="block text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-3"
            >
              交換方向
            </span>
            <div
              class="flex items-center justify-between bg-gray-50 dark:bg-zinc-800/40 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800/50"
            >
              <div class="flex flex-col items-center gap-1 flex-1 min-w-0">
                <span class="text-[10px] text-gray-400 font-bold tracking-wider"
                  >銀行口座</span
                >
                <span class="text-2xl">🏦</span>
                {#if exchangeQty > 0}
                  <span
                    class="text-xs font-bold font-mono break-all {exchangeDirection ===
                    'bankToCrypto'
                      ? 'text-red-500'
                      : 'text-green-500'}"
                  >
                    {exchangeDirection === "bankToCrypto"
                      ? "−"
                      : "+"}{formatMoney(exchangeQty)}
                  </span>
                {:else}
                  <span class="text-[10px] text-gray-400 font-mono break-all"
                    >{formatMoney(balances.bank)}</span
                  >
                {/if}
              </div>
              <div class="flex flex-col gap-1.5 px-3 justify-center">
                <Button
                  clear
                  onclick={() => {
                    exchangeDirection = "bankToCrypto";
                    exchangeResult = null;
                  }}
                  class="w-10 h-7 rounded-lg flex items-center justify-center transition-all {exchangeDirection ===
                  'bankToCrypto'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 dark:bg-zinc-800'}"
                >
                  <ion-icon name="arrow-forward-outline" class="text-sm"
                  ></ion-icon>
                </Button>
                <Button
                  clear
                  onclick={() => {
                    exchangeDirection = "cryptoToBank";
                    exchangeResult = null;
                  }}
                  class="w-10 h-7 rounded-lg flex items-center justify-center transition-all {exchangeDirection ===
                  'cryptoToBank'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-gray-100 dark:bg-zinc-800'}"
                >
                  <ion-icon name="arrow-back-outline" class="text-sm"
                  ></ion-icon>
                </Button>
              </div>
              <div class="flex flex-col items-center gap-1 flex-1 min-w-0">
                <span class="text-[10px] text-gray-400 font-bold tracking-wider"
                  >仮想通貨資金</span
                >
                <span class="text-2xl">🐤</span>
                {#if exchangeQty > 0}
                  <span
                    class="text-xs font-bold font-mono break-all {exchangeDirection ===
                    'bankToCrypto'
                      ? 'text-green-500'
                      : 'text-red-500'}"
                  >
                    {exchangeDirection === "bankToCrypto"
                      ? "+"
                      : "−"}{formatCrypto(exchangeQty)}
                  </span>
                {:else}
                  <span class="text-[10px] text-gray-400 font-mono break-all"
                    >{formatCrypto(balances.crypto)}</span
                  >
                {/if}
              </div>
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between mb-1 px-1">
              <span
                class="text-xs font-semibold text-gray-500 dark:text-zinc-400"
              >
                利用可能:
                <span class="font-mono font-bold text-gray-900 dark:text-white">
                  {exchangeDirection === "bankToCrypto"
                    ? formatMoney(exchangeAvailable)
                    : formatCrypto(exchangeAvailable)}
                </span>
              </span>
              <button
                class="quick-chip"
                onclick={setExchangeMax}
                disabled={exchangeAvailable <= 0}
              >
                最大
              </button>
            </div>
            <List inset class="my-0">
              <ListInput
                label="交換金額"
                id="exchangeAmountInput"
                type="text"
                inputmode="numeric"
                maxlength={MAX_INPUT_LEN}
                placeholder="金額を入力してください"
                value={exchangeAmount}
                oninput={onExchangeInput}
                error={exchangeOver ? "残高が不足しています" : undefined}
              >
                {#snippet media()}
                  <div class="font-bold text-gray-400 dark:text-zinc-500">
                    {exchangeDirection === "bankToCrypto" ? "$" : "ℬ"}
                  </div>
                {/snippet}
              </ListInput>
            </List>
          </div>

          <Button
            large
            rounded
            onclick={handleExchange}
            disabled={exchangeLoading || exchangeQty <= 0 || exchangeOver}
            class="w-full h-14 bg-indigo-600 disabled:opacity-40 disabled:bg-gray-300 dark:disabled:bg-zinc-800 text-white font-bold text-base shadow-lg"
          >
            {#if exchangeLoading}
              <div
                class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
              ></div>
            {:else}
              <div class="flex items-center gap-1.5">
                <ion-icon name="swap-horizontal"></ion-icon><span
                  >交換を実行</span
                >
              </div>
            {/if}
          </Button>

          {#if exchangeResult}
            <div
              in:fly={{ y: 8, duration: 200 }}
              class="p-3 rounded-2xl border flex items-start gap-2.5 text-xs font-semibold leading-relaxed {exchangeResult.success
                ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400'
                : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400'}"
            >
              <ion-icon
                name={exchangeResult.success
                  ? "checkmark-circle"
                  : "alert-circle"}
                class="text-lg mt-0.5 flex-shrink-0"
              ></ion-icon>
              <div>{exchangeResult.message}</div>
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <!-- タブナビゲーションバー (iOS風のタブバー)
       fixed の包含ブロックはコンポーネント冒頭の transform ラッパー(画面領域と同サイズ)。
       そのため left/right/bottom は「画面領域の内側」からのオフセットで指定する。
       bgClass="hidden": konsta Tabbar は丸ピルの背後に固定高さの半透明グラデーション矩形(c.bg)を
       常時描画し、ピルの実際の高さと無関係なため下端で背景色が不連続になる「影の切れ目」の原因になる。
       丸ピル自体が自前で背景を持つため、konsta既定の矩形背景は hidden で消す。 -->
  <div>
    <Tabbar
      labels
      class="left-3 right-3 bottom-3 fixed w-auto!"
      bgClass="hidden"
      innerClass="h-16!"
    >
      <ToolbarPane>
        <TabbarLink
          active={activeTab === "currencies"}
          onclick={() => {
            activeTab = "currencies";
            exchangeResult = null;
          }}
          label="取引"
        >
          {#snippet icon()}
            <ion-icon
              name={activeTab === "currencies"
                ? "trending-up"
                : "trending-up-outline"}
              class="text-xl"
            ></ion-icon>
          {/snippet}
        </TabbarLink>
        <TabbarLink
          active={activeTab === "exchange"}
          onclick={() => {
            activeTab = "exchange";
            tradeResult = null;
          }}
          label="為替交換"
        >
          {#snippet icon()}
            <ion-icon
              name={activeTab === "exchange"
                ? "swap-horizontal"
                : "swap-horizontal-outline"}
              class="text-xl"
            ></ion-icon>
          {/snippet}
        </TabbarLink>
      </ToolbarPane>
    </Tabbar>
  </div>
</Page>
</div>

<style>
  /* HTMLのinputを使う際にスピンボタンが表示されないようにする */
  :global(input[type="number"]::-webkit-outer-spin-button),
  :global(input[type="number"]::-webkit-inner-spin-button) {
    -webkit-appearance: none;
    appearance: none;
    margin: 0;
  }
  :global(input[type="number"]) {
    -moz-appearance: textfield;
    appearance: textfield;
  }

  /* クイック入力チップ */
  .quick-chip {
    font-size: 12px;
    font-weight: 700;
    padding: 5px 12px;
    border-radius: 9999px;
    background: rgba(99, 102, 241, 0.12);
    color: #4f46e5;
    transition:
      transform 0.1s ease,
      opacity 0.15s ease;
  }
  :global(.dark) .quick-chip {
    background: rgba(99, 102, 241, 0.2);
    color: #a5b4fc;
  }
  .quick-chip:active {
    transform: scale(0.94);
  }
  .quick-chip:disabled {
    opacity: 0.35;
  }
  .quick-chip-sell {
    background: rgba(113, 113, 122, 0.15);
    color: #52525b;
  }
  :global(.dark) .quick-chip-sell {
    background: rgba(113, 113, 122, 0.25);
    color: #d4d4d8;
  }
</style>
