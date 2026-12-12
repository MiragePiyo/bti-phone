<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { Page, Navbar, Block, Preloader } from "konsta/svelte";
  import JammerPanel from "./JammerPanel.svelte";

  interface VehicleSignal {
    active: boolean;
    label?: string;
    plate?: string;
    distance?: number;
    strength?: number;
    scouted?: boolean;
    // "manual": ハッキングボタンで開始する対象（例: crew2人以上のTitanHack）
    // "auto": 範囲内に一定時間居るだけで自動成功する対象（例: crewソロ時のTitanHack）
    // "jammer": パレト銀行のジャマー画面（計算問題＋耐力ゲージ）
    mode?: "manual" | "auto" | "jammer";
    canHack?: boolean;
    progress?: number; // 0〜1（"auto"時のみ）
  }

  const POLL_MS = 2000;
  const BAR_COUNT = 5;

  const hintByStrength: Record<number, string> = {
    0: "反応なし。会場内を移動して探そう。",
    1: "微弱な反応。この付近にいるはずだ。",
    2: "反応あり。距離を詰めよう。",
    3: "反応が強くなってきた。近い。",
    4: "かなり近い。周囲を確認しよう。",
    5: "目の前だ！ナンバーを確認しろ。",
  };

  let signal = $state<VehicleSignal | null>(null);
  let loading = $state(true);
  let hacking = $state(false);

  async function loadSignal() {
    try {
      const res = await fetchNui<VehicleSignal>("getVehicleSignal");
      signal = res && typeof res === "object" ? res : { active: false };
    } catch (err) {
      console.error("Failed to fetch vehicle signal:", err);
      signal = { active: false };
    } finally {
      loading = false;
    }
  }

  async function startHack() {
    if (hacking) return;
    hacking = true;
    try {
      await fetchNui("startTrackerHack");
      await loadSignal();
    } catch (err) {
      console.error("Failed to start tracker hack:", err);
    } finally {
      hacking = false;
    }
  }

  onMount(() => {
    loadSignal();
    const timer = setInterval(loadSignal, POLL_MS);
    return () => clearInterval(timer);
  });

  let strength = $derived(signal?.strength ?? 0);
  let progressPercent = $derived(Math.round((signal?.progress ?? 0) * 100));
</script>

<div class="h-full overflow-hidden" style="transform: translateZ(0);">
  {#if !loading && signal?.mode === "jammer"}
    <JammerPanel />
  {:else}
  <Page
    class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
  >
    <Navbar title="探知" class="ui-navbar" />

    {#if loading}
      <div
        class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20"
      >
        <Preloader />
        <p class="mt-3 text-sm">信号を確認中...</p>
      </div>
    {:else if !signal?.active}
      <Block
        strong
        inset
        class="relative text-center my-6 flex flex-col items-center justify-center p-6"
      >
        <ion-icon name="radio-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">追跡対象がありません</p>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-500">
          解析完了後、対象車両を確保するまで探知信号を受信できます。
        </p>
      </Block>
    {:else}
      <Block class="mt-0">
        <div
          class="bg-gradient-to-br from-emerald-600 to-teal-700 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden"
        >
          <div class="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
            <ion-icon name="radio" style="font-size: 150px;"></ion-icon>
          </div>
          <div class="relative z-10 space-y-2">
            <span class="text-xs font-bold uppercase tracking-widest text-emerald-100"
              >Target Signal</span
            >
            <h2 class="text-2xl font-black tracking-tight">{signal.label ?? "不明な車両"}</h2>
            <p class="text-xs text-emerald-100/90">ナンバー: {signal.plate ?? "不明"}</p>
            {#if signal.scouted}
              <span
                class="inline-flex items-center gap-1 mt-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/20"
              >
                <ion-icon name="binoculars" style="font-size: 11px;"></ion-icon>
                下見済み・高精度
              </span>
            {/if}
          </div>
        </div>
      </Block>

      <!-- 信号強度バー（携帯の電波表示のような棒グラフ） -->
      <Block strong inset class="mt-4 py-6 flex flex-col items-center">
        <div class="flex items-end gap-2 h-16">
          {#each Array(BAR_COUNT) as _, i}
            {@const active = i < strength}
            <div
              class="w-4 rounded-t-sm transition-colors duration-300 {active
                ? 'bg-emerald-500'
                : 'bg-gray-300 dark:bg-gray-700'}"
              style="height: {24 + i * 10}px;"
            ></div>
          {/each}
        </div>
        <p class="mt-4 text-sm font-bold text-gray-700 dark:text-gray-300">
          {hintByStrength[strength]}
        </p>
        {#if signal.distance !== undefined}
          <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
            推定距離: 約{signal.distance}m
          </p>
        {/if}
      </Block>

      {#if signal.mode === "auto"}
        <Block strong inset class="mt-4 py-5">
          <p class="text-sm font-bold text-gray-700 dark:text-gray-300 text-center">
            {progressPercent > 0 ? "ハッキング中..." : "対象の範囲内で待機してください"}
          </p>
          <div class="mt-3 h-2 w-full rounded-full bg-gray-200 dark:bg-gray-700 overflow-hidden">
            <div
              class="h-full bg-emerald-500 transition-all duration-500"
              style="width: {progressPercent}%;"
            ></div>
          </div>
          <p class="mt-2 text-xs text-gray-500 dark:text-gray-400 text-center">
            {progressPercent}%
          </p>
        </Block>
      {:else if signal.mode === "manual"}
        <Block class="mt-4">
          <button
            type="button"
            class="w-full rounded-2xl py-3 text-sm font-bold transition-colors {signal.canHack &&
            !hacking
              ? 'bg-emerald-600 text-white active:bg-emerald-700'
              : 'bg-gray-300 dark:bg-gray-700 text-gray-500 dark:text-gray-400'}"
            disabled={!signal.canHack || hacking}
            onclick={startHack}
          >
            {hacking
              ? "ハッキング中..."
              : signal.canHack
                ? "ハッキングを開始"
                : "対象に接近してください"}
          </button>
        </Block>
      {/if}

      <Block class="mt-2">
        <p class="text-[10px] text-gray-500 dark:text-gray-400 text-center">
          会場内には似た車種のダミーも紛れている。ナンバーを照合してから乗り込もう。
        </p>
      </Block>
    {/if}
  </Page>
  {/if}
</div>
