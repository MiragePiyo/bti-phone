<script lang="ts">
  // 雲治安（ウン・チーアン）— 街の状態を眺めるアプリ。閲覧専用。
  //
  // 表示している値は bti-lib の GetCityStateDetail / GetCityStateHistory がすべて。
  // 計算式も重みもこちらには持たない（表示層に式を置くと二重管理になる）。
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import {
    Page,
    Navbar,
    Preloader,
    Block,
    BlockTitle,
    BlockFooter,
    List,
    ListItem,
    Badge,
    Segmented,
    SegmentedButton,
    Button,
  } from "konsta/svelte";
  import MetricCard from "./MetricCard.svelte";
  import {
    statLabel,
    statIcon,
    statColor,
    type CityStateResponse,
  } from "./types";

  let loading = $state(true);
  let errorMsg = $state("");
  let data = $state<CityStateResponse | null>(null);
  let tab = $state<"overview" | "events">("overview");

  async function load() {
    loading = true;
    errorMsg = "";
    try {
      const res = await fetchNui<CityStateResponse | null>("getCityState");
      if (!res || res.available === false) {
        data = null;
        errorMsg = "街の観測データを取得できませんでした。";
      } else {
        // Lua の空テーブルは JSON 化すると {} になり配列として扱えない
        data = {
          ...res,
          history: Array.isArray(res.history) ? res.history : [],
          breakdown: Array.isArray(res.breakdown) ? res.breakdown : [],
          events: Array.isArray(res.events) ? res.events : [],
        };
      }
    } catch (err) {
      console.error("Failed to fetch city state:", err);
      errorMsg = "街の観測データを取得できませんでした。";
    } finally {
      loading = false;
    }
  }

  onMount(load);

  let securityHistory = $derived((data?.history ?? []).map((p) => p.security));
  let economyHistory = $derived((data?.history ?? []).map((p) => p.economy));
  let underworldHistory = $derived((data?.history ?? []).map((p) => p.underworld));

  // 'YYYY-MM-DD HH:mm:ss' → 'HH:mm'（Safari 系は空白区切りをパースできないので T へ）
  function hhmm(s: string | null): string {
    if (!s) return "--:--";
    const d = new Date(s.replace(" ", "T"));
    if (Number.isNaN(d.getTime())) return "--:--";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  function relative(s: string | null): string {
    if (!s) return "";
    const t = new Date(s.replace(" ", "T")).getTime();
    if (Number.isNaN(t)) return "";
    const min = Math.floor(Math.max(0, Date.now() - t) / 60000);
    if (min < 1) return "たった今";
    if (min < 60) return `${min}分前`;
    const h = Math.floor(min / 60);
    return h < 24 ? `${h}時間前` : `${Math.floor(h / 24)}日前`;
  }
</script>

<Page class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar">
  <Navbar title="雲治安" subtitle="ウン・チーアン" class="pt-12 sticky pb-2" bgClass="bg-transparent!">
    {#snippet right()}
      <button
        type="button"
        class="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition focus:outline-none"
        onclick={load}
        aria-label="再読み込み"
      >
        <ion-icon
          name="sync-outline"
          class={loading ? "animate-spin text-indigo-500" : ""}
          style="font-size: 19px;"
        ></ion-icon>
      </button>
    {/snippet}
  </Navbar>

  <!-- タブ切り替え（Konsta UI Segmented） -->
  <div class="px-4 pt-1 pb-3 shrink-0">
    <Segmented strong rounded class="my-0">
      <SegmentedButton
        active={tab === "overview"}
        onClick={() => (tab = "overview")}
      >
        <span class="flex items-center justify-center gap-1.5 font-semibold text-xs">
          <ion-icon name="analytics-outline" style="font-size: 15px;"></ion-icon>
          指標
        </span>
      </SegmentedButton>
      <SegmentedButton
        active={tab === "events"}
        onClick={() => (tab = "events")}
      >
        <span class="flex items-center justify-center gap-1.5 font-semibold text-xs">
          <ion-icon name="newspaper-outline" style="font-size: 15px;"></ion-icon>
          出来事
        </span>
      </SegmentedButton>
    </Segmented>
  </div>

  {#if loading}
    <div class="flex flex-col items-center justify-center py-24 text-gray-400 dark:text-zinc-500 space-y-3">
      <Preloader class="k-color-brand-blue" />
      <p class="text-xs font-semibold tracking-wide">街の観測データを取得中...</p>
    </div>
  {:else if !data}
    <Block strong inset class="text-center py-10 my-4 space-y-3">
      <div class="w-14 h-14 mx-auto rounded-full bg-red-50 dark:bg-red-950/20 text-red-500 flex items-center justify-center">
        <ion-icon name="cloud-offline-outline" style="font-size: 32px;"></ion-icon>
      </div>
      <div>
        <p class="text-sm font-bold text-gray-900 dark:text-white">接続エラー</p>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mt-1">{errorMsg}</p>
      </div>
      <Button
        rounded
        class="max-w-35 mx-auto bg-blue-600 hover:bg-blue-500 text-white font-bold"
        onclick={load}
      >
        再試行
      </Button>
    </Block>
  {:else if tab === "overview"}
    <div class="px-4 space-y-3.5 pb-28">
      <!-- 観測ステータスバー -->
      <div class="flex items-center justify-between px-1 text-xs text-gray-500 dark:text-zinc-400">
        <div class="flex items-center gap-1.5">
          <span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
          <span class="font-medium text-[11px]">24分周期で観測中</span>
        </div>
        <div class="text-[11px] font-mono">
          最終更新 {hhmm(data.updatedAt)} <span class="text-gray-400">({relative(data.updatedAt)})</span>
        </div>
      </div>

      <!-- 3つの指標カード -->
      <MetricCard
        title="治安度"
        caption="事件・通報の少なさ。50が平常"
        value={data.security}
        target={data.target?.security ?? null}
        history={securityHistory}
        color="#10b981"
        icon="shield-checkmark"
        centered
      />
      <MetricCard
        title="経済活況度"
        caption="売買・仕事などの金の動き"
        value={data.economy}
        target={data.target?.economy ?? null}
        history={economyHistory}
        color="#0ea5e9"
        icon="trending-up"
      />
      <MetricCard
        title="裏社会の活性度"
        caption="盗品の流通。表に出ない出来事も計上"
        value={data.underworld}
        target={data.target?.underworld ?? null}
        history={underworldHistory}
        color="#a855f7"
        icon="skull"
      />

      <!-- 観測の内訳（どの出来事が指標を動かしたのか） -->
      <div class="pt-2">
        <div class="flex items-baseline justify-between px-1 mb-1.5">
          <span class="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
            観測の内訳
          </span>
          <span class="text-[11px] text-gray-400 dark:text-zinc-500 font-medium">
            直近 {Math.round((data.windowSec || 0) / 60)} 分間の集計
          </span>
        </div>

        {#if data.breakdown.length === 0}
          <Block strong inset class="text-center py-6 text-gray-400 dark:text-zinc-500 text-xs my-0">
            この時間帯に記録された出来事はありません。
          </Block>
        {:else}
          <div class="rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm">
            <List strongIos outlineIos class="my-0">
              {#each data.breakdown as row (row.statId)}
                {@const icon = statIcon(row.statId)}
                {@const colorInfo = statColor(row.statId)}
                <ListItem title={statLabel(row.statId)}>
                  {#snippet media()}
                    <div class="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 {colorInfo.bgClass}">
                      <ion-icon name={icon} style="font-size: 16px;"></ion-icon>
                    </div>
                  {/snippet}
                  {#snippet after()}
                    <div class="flex items-center gap-1.5 shrink-0">
                      <span class="font-mono font-bold text-sm text-gray-900 dark:text-white tabular-nums">
                        {row.public}件
                      </span>
                      {#if row.stealth > 0}
                        <Badge colors={{ bg: "bg-purple-600" }} class="text-2xs px-1.5 py-0.5">
                          +{row.stealth} 隠密
                        </Badge>
                      {/if}
                    </div>
                  {/snippet}
                </ListItem>
              {/each}
            </List>

            {#if data.textDelta !== 0}
              <div class="px-4 py-2.5 bg-gray-50 dark:bg-zinc-800/40 border-t border-gray-100 dark:border-zinc-800 flex items-center justify-between text-xs">
                <span class="text-gray-500 dark:text-zinc-400 flex items-center gap-1 font-medium">
                  <ion-icon name="chatbubbles-outline" class="text-indigo-500"></ion-icon>
                  世論による補正
                </span>
                <span class="font-mono font-bold {data.textDelta > 0 ? 'text-emerald-500' : 'text-rose-500'}">
                  {data.textDelta > 0 ? "+" : ""}{data.textDelta.toFixed(3)}
                </span>
              </div>
            {/if}
          </div>
        {/if}
      </div>

      <!-- 注記フッター -->
      <BlockFooter class="text-[11px] leading-relaxed text-gray-400 dark:text-zinc-500 px-1 pt-1">
        ※ 指標の値は急激な変動を防ぐため移動平均で均されています。出来事の直後には即時反映されません。
      </BlockFooter>
    </div>
  {:else}
    <!-- 出来事タブ（生ログの時系列表示） -->
    <div class="px-4 pb-28 space-y-2">
      <div class="px-1 mb-1.5">
        <span class="text-xs font-bold text-gray-500 dark:text-zinc-400 uppercase tracking-wider">
          出来事ログ（生データ）
        </span>
      </div>

      {#if data.events.length === 0}
        <Block strong inset class="text-center py-10 text-gray-400 dark:text-zinc-500 text-sm my-0">
          記録された出来事がありません
        </Block>
      {:else}
        <div class="rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm">
          <List strongIos outlineIos dividers class="my-0">
            {#each data.events as ev (ev.id)}
              {@const icon = statIcon(ev.stat_id)}
              {@const colorInfo = statColor(ev.stat_id)}
              <ListItem title={statLabel(ev.stat_id)}>
                {#snippet media()}
                  <div class="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 {colorInfo.bgClass}">
                    <ion-icon name={icon} style="font-size: 18px;"></ion-icon>
                  </div>
                {/snippet}
                {#snippet subtitle()}
                  <div class="flex items-center gap-1.5 mt-0.5 flex-wrap">
                    <span class="text-[11px] text-gray-400 dark:text-zinc-500 font-mono">
                      {hhmm(ev.created_at)}
                    </span>
                    {#if Number(ev.is_public) === 0}
                      <Badge colors={{ bg: "bg-purple-600" }} class="text-[9px] px-1.5 py-0.5">
                        非公開
                      </Badge>
                    {/if}
                    {#if ev.claimed_by}
                      <Badge colors={{ bg: "bg-emerald-600" }} class="text-[9px] px-1.5 py-0.5">
                        投稿で言及済
                      </Badge>
                    {/if}
                  </div>
                {/snippet}
                {#snippet after()}
                  {#if ev.amount > 1}
                    <span class="font-mono font-bold text-xs text-gray-600 dark:text-zinc-400 tabular-nums">
                      ×{ev.amount}
                    </span>
                  {/if}
                {/snippet}
              </ListItem>
            {/each}
          </List>
        </div>
      {/if}
    </div>
  {/if}
</Page>
