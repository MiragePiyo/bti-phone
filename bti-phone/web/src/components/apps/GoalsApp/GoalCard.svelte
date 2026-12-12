<script lang="ts">
  import { formatReward, type GoalEntry } from "./goalsModel";
  import { Badge } from "konsta/svelte";

  let {
    goal,
    subtitle,
    onclick,
    reorder,
    expandable,
    expanded,
  } = $props<{
    goal: GoalEntry;
    subtitle?: string;
    onclick?: () => void;
    reorder?: {
      onUp: () => void;
      onDown: () => void;
      isFirst: boolean;
      isLast: boolean;
    };
    /** ラダー親カード。タップは詳細ではなく開閉。locked でも押せる */
    expandable?: boolean;
    expanded?: boolean;
  }>();

  const expiresLabel = $derived.by(() => {
    if (!goal.expiresAt) return null;
    const remainingMs = goal.expiresAt * 1000 - Date.now();
    if (remainingMs <= 0) return "まもなく更新";
    const hours = Math.floor(remainingMs / 3_600_000);
    if (hours >= 24) return `残り${Math.floor(hours / 24)}日`;
    if (hours >= 1) return `残り${hours}時間`;
    return "まもなく更新";
  });

  const rewardLine = $derived(formatReward(goal.reward));
</script>

<div
  class="w-full bg-white dark:bg-zinc-900 rounded-2xl p-3.5 flex items-center gap-3.5 shadow-sm border border-black/5 dark:border-white/5 relative overflow-hidden {goal.locked
    ? 'opacity-60'
    : ''}"
>
  <!-- クリック可能なメインエリア -->
  <button
    type="button"
    class="flex-1 min-w-0 flex items-center gap-3.5 text-left focus:outline-none disabled:cursor-not-allowed transition active:scale-[0.99]"
    disabled={goal.locked && !expandable}
    onclick={() => {
      if (expandable || !goal.locked) onclick?.();
    }}
  >
    <!-- 左側アイコンバッジ -->
    <div
      class="shrink-0 w-11 h-11 rounded-2xl flex items-center justify-center transition-colors {goal.locked
        ? 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-600'
        : goal.completed
          ? 'bg-amber-500/15 text-amber-500'
          : goal.pinned
            ? 'bg-indigo-500/15 text-indigo-500'
            : goal.scope === 'shared'
              ? 'bg-sky-500/15 text-sky-500'
              : 'bg-blue-500/15 text-blue-500'}"
    >
      {#if goal.locked}
        <ion-icon name="lock-closed" style="font-size: 20px;"></ion-icon>
      {:else if goal.completed}
        <ion-icon name="trophy" style="font-size: 22px;"></ion-icon>
      {:else if goal.pinned}
        <ion-icon name="pin" style="font-size: 20px;"></ion-icon>
      {:else if goal.scope === "shared"}
        <ion-icon name="people" style="font-size: 20px;"></ion-icon>
      {:else}
        <ion-icon name="flag" style="font-size: 20px;"></ion-icon>
      {/if}
    </div>

    <!-- コンテンツ領域 -->
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-1.5 flex-wrap">
        <span class="font-bold text-sm text-gray-900 dark:text-white truncate">
          {goal.label}
        </span>
        {#if expandable}
          <Badge colors={{ bg: "bg-blue-600" }} class="text-[9px] px-1.5 py-0.5 font-bold">
            系統
          </Badge>
        {/if}
        {#if goal.scope === "shared" && !goal.locked}
          <Badge colors={{ bg: "bg-sky-600" }} class="text-[9px] px-1.5 py-0.5 font-bold">
            みんなの目標
          </Badge>
        {/if}
        {#if expiresLabel && !goal.completed}
          <Badge colors={{ bg: "bg-amber-600" }} class="text-[9px] px-1.5 py-0.5 font-bold">
            {expiresLabel}
          </Badge>
        {/if}
      </div>

      {#if goal.locked}
        <p class="text-xs text-gray-400 dark:text-zinc-600 mt-1 font-medium">条件を満たすと解放されます</p>
      {:else if goal.completed}
        <p class="text-xs text-amber-600 dark:text-amber-400 font-semibold mt-1 truncate flex items-center gap-1">
          <ion-icon name="checkmark-circle" class="text-sm"></ion-icon>
          達成済み{rewardLine ? `・${rewardLine}` : ""}
        </p>
      {:else}
        <p class="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate leading-relaxed">
          {subtitle ?? goal.description}
        </p>
        <div class="mt-2 flex items-center gap-2.5">
          <div class="flex-1 h-2 rounded-full bg-gray-100 dark:bg-zinc-800 overflow-hidden">
            <div
              class="h-full bg-linear-to-r from-blue-500 to-indigo-500 rounded-full transition-all duration-500"
              style="width: {Math.min(goal.percent ?? 0, 100)}%;"
            ></div>
          </div>
          <span class="text-[11px] font-mono font-bold text-gray-600 dark:text-zinc-400 shrink-0 tabular-nums">
            {goal.progress}/{goal.target}
          </span>
        </div>
        {#if goal.scope === "shared"}
          <p class="text-[11px] font-semibold text-sky-600 dark:text-sky-400 mt-1">
            あなたの貢献: {goal.myContribution ?? 0}
          </p>
        {/if}
      {/if}
    </div>
  </button>

  <!-- 右端：並び替えボタン または 矢印アイコン -->
  {#if reorder}
    <div
      class="flex flex-col gap-1 shrink-0 pl-1 border-l border-gray-100 dark:border-zinc-800/80"
      aria-label="並び替え"
    >
      <button
        type="button"
        class="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 disabled:opacity-20 flex items-center justify-center active:scale-90 transition focus:outline-none"
        disabled={reorder.isFirst}
        onclick={reorder.onUp}
        aria-label="上へ移動"
      >
        <ion-icon name="chevron-up" style="font-size: 14px;"></ion-icon>
      </button>
      <button
        type="button"
        class="w-7 h-7 rounded-lg bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-zinc-400 disabled:opacity-20 flex items-center justify-center active:scale-90 transition focus:outline-none"
        disabled={reorder.isLast}
        onclick={reorder.onDown}
        aria-label="下へ移動"
      >
        <ion-icon name="chevron-down" style="font-size: 14px;"></ion-icon>
      </button>
    </div>
  {:else if expandable}
    <button
      type="button"
      class="text-gray-400 dark:text-zinc-500 shrink-0 focus:outline-none"
      onclick={() => onclick?.()}
      aria-label={expanded ? "段を閉じる" : "段を開く"}
    >
      <ion-icon
        name={expanded ? "chevron-up" : "chevron-down"}
        style="font-size: 18px;"
      ></ion-icon>
    </button>
  {:else if !goal.locked}
    <button
      type="button"
      class="text-gray-300 dark:text-zinc-700 shrink-0 focus:outline-none"
      onclick={() => onclick?.()}
      aria-label="詳細を開く"
    >
      <ion-icon name="chevron-forward" style="font-size: 16px;"></ion-icon>
    </button>
  {/if}
</div>
