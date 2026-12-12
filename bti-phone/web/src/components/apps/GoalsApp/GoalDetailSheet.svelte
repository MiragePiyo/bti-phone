<script lang="ts">
  import { Sheet, Block, List, ListInput, Button, Badge } from "konsta/svelte";
  import { ITEMS } from "../HintsApp/data/items";
  import { phoneState } from "../../../store/phone";
  import { hintDeepLink } from "../../../store/hintDeepLink";
  import { fetchNui } from "../../../utils/fetchNui";
  import { formatReward, type GoalEntry } from "./goalsModel";

  let {
    opened = $bindable(false),
    goal,
    onPinChange,
  } = $props<{
    opened: boolean;
    goal: GoalEntry | null;
    onPinChange?: () => void;
  }>();

  let reminderOpen = $state(false);
  let remindAt = $state("");
  let reminderSaving = $state(false);
  let reminderError = $state("");

  const itemInfo = $derived(
    goal?.reward?.item ? ITEMS[goal.reward.item] : undefined,
  );
  const rewardLine = $derived(goal ? formatReward(goal.reward) : "");

  function openHint() {
    if (!goal?.hintPage) return;
    opened = false;
    hintDeepLink.set(goal.hintPage);
    phoneState.update((s) => ({ ...s, activeApp: "hints" }));
  }

  async function togglePin() {
    if (!goal || goal.locked) return;
    try {
      if (goal.pinned) {
        await fetchNui("removeGoalPin", { goalId: goal.id });
      } else {
        await fetchNui("setGoalPin", { goalId: goal.id, sort: 0 });
      }
      onPinChange?.();
    } catch (err) {
      console.error("pin failed", err);
    }
  }

  function pad(n: number) {
    return n < 10 ? "0" + n : String(n);
  }

  function defaultRemindAt() {
    const d = new Date(Date.now() + 60 * 60 * 1000);
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  async function addReminder() {
    if (!goal) return;
    reminderSaving = true;
    reminderError = "";
    try {
      const res = await fetchNui<{ success?: boolean }>(
        "createReminder",
        {
          title: goal.label,
          notes: goal.description,
          remindAt: remindAt || defaultRemindAt(),
        },
      );
      if (!res?.success) {
        reminderError = "保存に失敗しました";
      } else {
        reminderOpen = false;
      }
    } catch {
      reminderError = "保存に失敗しました";
    } finally {
      reminderSaving = false;
    }
  }
</script>

{#if goal}
  <!-- バックドロップ（背後を暗くぼかしてモーダルと同化するのを防止） -->
  {#if opened}
    <button
      type="button"
      class="ui-hints-sheet-backdrop"
      aria-label="閉じる"
      onclick={() => (opened = false)}
    ></button>
  {/if}

  <Sheet
    class="rounded-t-3xl bg-white dark:bg-zinc-900 border-t border-x border-black/10 dark:border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.35)] max-h-[85vh] overflow-y-auto no-scrollbar z-40 {opened ? '' : 'invisible'}"
    {opened}
    backdrop={false}
    onBackdropClick={() => (opened = false)}
  >
    <div class="p-5 space-y-4">
      <!-- シートのハンドルバー -->
      <div class="w-10 h-1 rounded-full bg-gray-300 dark:bg-zinc-700 mx-auto -mt-1 mb-2"></div>

      <!-- 目標ヘッダー -->
      <div class="flex items-start gap-3">
        <div
          class="w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 shadow-sm {goal.completed
            ? 'bg-amber-500/15 text-amber-500'
            : goal.scope === 'shared'
              ? 'bg-sky-500/15 text-sky-500'
              : 'bg-blue-500/15 text-blue-500'}"
        >
          {#if goal.completed}
            <ion-icon name="trophy" style="font-size: 26px;"></ion-icon>
          {:else if goal.scope === "shared"}
            <ion-icon name="people" style="font-size: 24px;"></ion-icon>
          {:else}
            <ion-icon name="flag" style="font-size: 24px;"></ion-icon>
          {/if}
        </div>
        <div class="min-w-0 flex-1 pt-0.5">
          <div class="flex items-center gap-1.5 flex-wrap">
            <h3 class="font-bold text-lg text-gray-900 dark:text-white leading-tight">
              {goal.label}
            </h3>
            {#if goal.scope === "shared"}
              <Badge colors={{ bg: "bg-sky-600" }} class="text-[9px] px-1.5 py-0.5">みんなの目標</Badge>
            {/if}
            {#if goal.completed}
              <Badge colors={{ bg: "bg-amber-600" }} class="text-[9px] px-1.5 py-0.5">達成済み</Badge>
            {/if}
          </div>
          <p class="text-xs text-gray-500 dark:text-zinc-400 mt-1 leading-relaxed">
            {goal.description}
          </p>
        </div>
      </div>

      <!-- 進捗 & 報酬カード -->
      <div class="grid grid-cols-2 gap-3">
        <!-- 進捗 -->
        <div class="rounded-2xl bg-gray-50 dark:bg-zinc-800/80 border border-black/5 dark:border-white/5 p-3.5 shadow-xs">
          <span class="text-2xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block mb-1">
            進捗状況
          </span>
          <div class="text-xl font-bold font-mono text-gray-900 dark:text-white tabular-nums">
            {goal.progress} <span class="text-xs text-gray-400 font-sans">/ {goal.target}</span>
          </div>
          <div class="mt-2 h-1.5 rounded-full bg-gray-200 dark:bg-zinc-700 overflow-hidden">
            <div
              class="h-full bg-blue-500 rounded-full"
              style="width: {Math.min(goal.percent ?? 0, 100)}%;"
            ></div>
          </div>
        </div>

        <!-- 報酬 -->
        <div class="rounded-2xl bg-gray-50 dark:bg-zinc-800/80 border border-black/5 dark:border-white/5 p-3.5 shadow-xs">
          <span class="text-2xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider block mb-1">
            達成報酬
          </span>
          <div class="text-sm font-bold text-gray-900 dark:text-white leading-tight">
            {rewardLine || "なし"}
          </div>
          {#if itemInfo}
            <p class="text-2xs text-gray-400 dark:text-zinc-500 mt-1 line-clamp-2">
              {itemInfo.desc}
            </p>
          {/if}
        </div>
      </div>

      <!-- みんなの目標：貢献者ランキング -->
      {#if goal.scope === "shared"}
        <div class="rounded-2xl bg-gray-50 dark:bg-zinc-800/80 border border-black/5 dark:border-white/5 p-4 shadow-xs">
          <div class="flex items-center justify-between mb-2">
            <span class="text-xs font-bold text-sky-600 dark:text-sky-400 uppercase tracking-wider flex items-center gap-1">
              <ion-icon name="podium-outline"></ion-icon>
              貢献者ランキング
            </span>
            <span class="text-2xs text-gray-400">あなた: {goal.myContribution ?? 0}</span>
          </div>
          {#if Array.isArray(goal.contributors) && goal.contributors.length > 0}
            <div class="space-y-1.5">
              {#each goal.contributors as c, i (c.name + i)}
                <div class="flex items-center justify-between text-xs py-1.5 px-2.5 rounded-xl {i === 0 ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 font-bold' : 'bg-white dark:bg-zinc-700/50 text-gray-700 dark:text-zinc-300'}">
                  <span class="flex items-center gap-1.5 truncate">
                    <span class="font-mono">{i + 1}.</span> {c.name}
                  </span>
                  <span class="font-mono font-bold shrink-0">{c.amount}</span>
                </div>
              {/each}
            </div>
          {:else}
            <p class="text-xs text-gray-400 dark:text-zinc-500 text-center py-2">
              まだ貢献履歴はありません
            </p>
          {/if}
        </div>
      {/if}

      <!-- アクションボタン群 -->
      <div class="space-y-2 pt-1 pb-4">
        <button
          type="button"
          class="w-full py-3 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 transition active:scale-[0.98] {goal.pinned
            ? 'bg-amber-500/15 text-amber-600 dark:text-amber-400 border border-amber-500/30'
            : 'bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-gray-200 border border-black/5 dark:border-white/5'}"
          onclick={togglePin}
        >
          <ion-icon name={goal.pinned ? "pin-outline" : "pin"} class="text-base"></ion-icon>
          {goal.pinned ? "ピン留めを解除" : "ピン留めに追加"}
        </button>

        {#if goal.hintPage}
          <button
            type="button"
            class="w-full py-3 rounded-2xl text-xs font-bold bg-sky-500 text-white flex items-center justify-center gap-1.5 transition active:scale-[0.98] shadow-sm shadow-sky-500/30"
            onclick={openHint}
          >
            <ion-icon name="help-circle-outline" class="text-base"></ion-icon>
            やり方をヒントで見る
          </button>
        {/if}

        <button
          type="button"
          class="w-full py-3 rounded-2xl text-xs font-bold bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-gray-200 border border-black/5 dark:border-white/5 flex items-center justify-center gap-1.5 transition active:scale-[0.98]"
          onclick={() => {
            remindAt = defaultRemindAt();
            reminderError = "";
            reminderOpen = true;
          }}
        >
          <ion-icon name="alarm-outline" class="text-base"></ion-icon>
          リマインダーに登録
        </button>
      </div>
    </div>
  </Sheet>

  <!-- リマインダー登録用サブシート -->
  {#if reminderOpen}
    <button
      type="button"
      class="ui-hints-sheet-backdrop z-45"
      aria-label="閉じる"
      onclick={() => (reminderOpen = false)}
    ></button>
  {/if}

  <Sheet
    class="rounded-t-3xl bg-white dark:bg-zinc-900 border-t border-x border-black/10 dark:border-white/10 shadow-[0_-12px_40px_rgba(0,0,0,0.35)] z-50 {reminderOpen ? '' : 'invisible'}"
    opened={reminderOpen}
    backdrop={false}
    onBackdropClick={() => (reminderOpen = false)}
  >
    <div class="p-5 space-y-4">
      <div class="w-10 h-1 rounded-full bg-gray-300 dark:bg-zinc-700 mx-auto -mt-1 mb-2"></div>
      <div>
        <h4 class="font-bold text-base text-gray-900 dark:text-white">リマインダーに追加</h4>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mt-0.5 truncate">{goal.label}</p>
      </div>

      <List strong inset class="my-0">
        <ListInput
          type="datetime-local"
          label="リマインド日時"
          value={remindAt}
          onInput={(e: Event) => {
            remindAt = (e.target as HTMLInputElement).value;
          }}
        />
      </List>

      {#if reminderError}
        <p class="text-xs text-red-500 font-semibold">{reminderError}</p>
      {/if}

      <Button
        large
        rounded
        class="w-full bg-blue-600 text-white font-bold"
        disabled={reminderSaving}
        onclick={addReminder}
      >
        {reminderSaving ? "保存中..." : "追加する"}
      </Button>
    </div>
  </Sheet>
{/if}
