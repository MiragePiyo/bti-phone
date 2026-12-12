<script lang="ts">
  import { Block, BlockTitle, Preloader } from "konsta/svelte";
  import { parseServerDate } from "../../../utils/datetime";

  let {
    historyList = [],
    loading = false,
    errorMsg = "",
    onRefresh,
  }: {
    historyList: any[];
    loading?: boolean;
    errorMsg?: string;
    onRefresh: () => void;
  } = $props();

  function formatMoney(val: number) {
    return "$" + (val || 0).toLocaleString("en-US");
  }

  function formatTime(dateStr: string) {
    if (!dateStr) return "";
    const d = parseServerDate(dateStr);
    if (isNaN(d.getTime())) return "";
    return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  }

  // 今月の収支サマリー (当月分の入金/出金合計、ローカル暦月基準)
  let summary = $derived.by(() => {
    const now = new Date();
    let income = 0;
    let expense = 0;
    for (const tx of historyList) {
      const d = parseServerDate(tx.date);
      if (isNaN(d.getTime())) continue;
      if (d.getFullYear() !== now.getFullYear() || d.getMonth() !== now.getMonth())
        continue;
      if (tx.isOutgoing) expense += tx.amount || 0;
      else income += tx.amount || 0;
    }
    return { income, expense };
  });

  // 日付ラベル (今日 / 昨日 / M月D日)
  function dayLabel(dateStr: string) {
    const d = parseServerDate(dateStr);
    if (isNaN(d.getTime())) return "その他";
    const today = new Date();
    const startOf = (x: Date) =>
      new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diffDays = Math.round((startOf(today) - startOf(d)) / 86400000);
    if (diffDays <= 0) return "今日";
    if (diffDays === 1) return "昨日";
    return `${d.getMonth() + 1}月${d.getDate()}日`;
  }

  // 日付ごとにグルーピング (historyListは日付降順を前提)
  let groups = $derived.by(() => {
    const result: { label: string; items: any[] }[] = [];
    for (const tx of historyList) {
      const label = dayLabel(tx.date);
      const last = result[result.length - 1];
      if (last && last.label === label) last.items.push(tx);
      else result.push({ label, items: [tx] });
    }
    return result;
  });
</script>

<div class="flex-1 flex flex-col min-h-0 bg-[#F2F2F7] dark:bg-black " >
  <BlockTitle class="flex items-center justify-between uppercase mb-2 mt-0">
    <span>取引履歴</span>
    <button
      class="text-blue-600 dark:text-blue-400 text-xs font-bold flex items-center gap-1 active:opacity-60 transition focus:outline-none"
      onclick={onRefresh}
      disabled={loading}
    >
      <ion-icon name="sync-outline" class={loading ? "animate-spin" : ""}
      ></ion-icon>
      更新
    </button>
  </BlockTitle>

  <div class="flex-1 overflow-y-auto no-scrollbar pb-10 px-4 ">
    {#if loading}
      <div class="flex items-center justify-center py-10 ">
        <Preloader />
      </div>
    {:else if errorMsg}
      <Block strong inset class="text-center py-10 text-gray-500 text-sm ">
        {errorMsg}
      </Block>
    {:else if historyList.length === 0}
      <Block
        strong
        inset
        class="text-center py-12 text-gray-400 text-sm flex flex-col items-center justify-center gap-2 "
      >
        <ion-icon
          name="receipt-outline"
          style="font-size: 40px;"
          class="opacity-50"
        ></ion-icon>
        <span>取引履歴はありません。</span>
      </Block>
    {:else}
      <!-- 今月の収支サマリー -->
      <div class="grid grid-cols-2 gap-3 mb-4 ">
        <div
          class="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800/80 shadow-sm "
        >
          <div
            class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 mb-1 "
          >
            <ion-icon name="arrow-down" class="text-green-500"></ion-icon>
            今月の入金
          </div>
          <div class="text-lg font-bold font-mono tracking-tight text-green-500">
            +{formatMoney(summary.income)}
          </div>
        </div>
        <div
          class="p-3.5 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800/80 shadow-sm"
        >
          <div
            class="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 mb-1"
          >
            <ion-icon name="arrow-up" class="text-red-500"></ion-icon>
            今月の出金
          </div>
          <div class="text-lg font-bold font-mono tracking-tight text-red-500">
            -{formatMoney(summary.expense)}
          </div>
        </div>
      </div>

      <!-- 日付グループごとのリスト -->
      {#each groups as group (group.label)}
        <div
          class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 px-1 mt-4 mb-2 "
        >
          {group.label}
        </div>
        <div
          class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800/80 overflow-hidden"
        >
          {#each group.items as tx, i (tx.id)}
            <div
              class="flex items-center gap-3 px-4 py-3 {i > 0
                ? 'border-t border-gray-100 dark:border-zinc-800/60'
                : ''}"
            >
              <div
                class="w-10 h-10 rounded-full flex items-center justify-center shrink-0 {tx.isOutgoing
                  ? 'bg-red-50 dark:bg-red-950/20 text-red-500'
                  : 'bg-green-50 dark:bg-green-950/20 text-green-500'}"
              >
                <ion-icon
                  name={tx.isOutgoing ? "arrow-up-outline" : "arrow-down-outline"}
                  class="text-base"
                ></ion-icon>
              </div>
              <div class="flex-1 min-w-0">
                <div class="flex items-center gap-1.5">
                  <span class="font-semibold truncate"
                    >{tx.targetName || tx.message}</span
                  >
                  {#if tx.txNumber}
                    <span
                      class="text-[9px] font-mono font-bold text-gray-400 dark:text-zinc-500 bg-gray-100/50 dark:bg-zinc-800/60 px-1.5 py-0.5 rounded border border-gray-200/20 dark:border-zinc-700/30 shrink-0"
                      >{tx.txNumber}</span
                    >
                  {/if}
                </div>
                <div class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
                  {tx.targetName ? tx.message + " • " : ""}{formatTime(tx.date)}
                </div>
              </div>
              <div
                class="text-base font-bold font-mono tracking-tight shrink-0 {tx.isOutgoing
                  ? 'text-red-500'
                  : 'text-green-500'}"
              >
                {tx.isOutgoing ? "-" : "+"}{formatMoney(tx.amount)}
              </div>
            </div>
          {/each}
        </div>
      {/each}
    {/if}
  </div>
</div>
