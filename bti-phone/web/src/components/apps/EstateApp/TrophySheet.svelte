<script lang="ts">
  // トロフィー選択シート。ShowcaseVehicleSheet.svelteと同じSheet構成。
  // カタログ(30種)はEstateDetail側でestateGetTrophyCatalogから取得済みのものをpropsで受け取る
  // （スロットごとに再フェッチせず使い回す。unlockedはbti-goalsのIsCompleted判定込み）。
  import { Sheet } from "konsta/svelte";

  let {
    opened = $bindable(false),
    busy = false,
    catalog = [],
    currentTrophyId = null,
    onSelect,
    onClear,
  } = $props<{
    opened: boolean;
    busy?: boolean;
    catalog: any[];
    currentTrophyId?: string | null;
    onSelect: (trophyId: string) => void;
    onClear: () => void;
  }>();
</script>

<Sheet
  class="rounded-t-2xl {opened ? '' : 'invisible'}"
  {opened}
  onBackdropClick={() => (opened = false)}
>
  <div class="p-4">
    <p class="font-bold text-lg text-gray-900 dark:text-white">トロフィーを選ぶ</p>
    <p class="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
      対応する目標を達成すると解放されます。鍵アイコンは未解放です。
    </p>
  </div>
  <div class="max-h-96 overflow-y-auto no-scrollbar px-4 pb-4 flex flex-col gap-1.5">
    {#if currentTrophyId}
      <button
        type="button"
        class="w-full py-2.5 rounded-xl bg-red-50 dark:bg-red-950/30 text-red-500 text-sm font-semibold disabled:opacity-50"
        disabled={busy}
        onclick={onClear}
      >
        このスロットのトロフィーを外す
      </button>
    {/if}
    {#each catalog as trophy (trophy.id)}
      <button
        type="button"
        class="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition disabled:opacity-40
          {trophy.id === currentTrophyId
          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800'
          : 'bg-white dark:bg-zinc-900 border-gray-200/60 dark:border-zinc-700/60'}"
        disabled={busy || !trophy.unlocked}
        onclick={() => trophy.unlocked && onSelect(trophy.id)}
      >
        <div class="flex flex-col min-w-0">
          <span class="text-sm font-semibold text-gray-900 dark:text-white truncate">{trophy.label}</span>
          <span class="text-2xs text-gray-400 dark:text-gray-500 mt-0.5 truncate">{trophy.goalLabel}</span>
        </div>
        {#if !trophy.unlocked}
          <ion-icon name="lock-closed" style="font-size: 16px;" class="text-gray-400 shrink-0"></ion-icon>
        {:else if trophy.id === currentTrophyId}
          <ion-icon name="checkmark-circle" style="font-size: 18px;" class="text-amber-500 shrink-0"></ion-icon>
        {/if}
      </button>
    {/each}
  </div>
</Sheet>
