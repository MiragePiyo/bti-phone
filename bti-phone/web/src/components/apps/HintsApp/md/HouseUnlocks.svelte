<script lang="ts">
  import { onMount } from "svelte";
  import { BlockTitle, List, ListItem } from "konsta/svelte";
  import type { Place } from "@hints/catalog";
  import { fetchNui } from "../../../../utils/fetchNui";

  /** 動く部品 house_unlocks（hints_docs.md §3-4）: 空き巣で解放済みの物件。サーバーの既存の口 getHouseRobberyTargets */
  interface HouseEntry {
    id: number | string;
    label: string;
    district: string;
    x: number;
    y: number;
    z: number;
    isMansion?: boolean;
  }

  let { onPin }: { onPin: (p: Place) => void } = $props();

  let houses = $state<HouseEntry[]>([]);
  let loading = $state(true);

  async function load() {
    loading = true;
    try {
      const res = await fetchNui<{ houses?: HouseEntry[] }>("getHouseRobberyTargets", {});
      houses = Array.isArray(res?.houses) ? res.houses : [];
    } catch {
      houses = [];
    } finally {
      loading = false;
    }
  }

  onMount(load);
</script>

<div class="!my-2">
  <div class="flex items-center justify-between pr-4">
    <BlockTitle class="!mt-4 !mb-1 text-[13px]">解放済みの家</BlockTitle>
    <button type="button" class="text-[12px] text-sky-500 font-medium active:opacity-75 transition-opacity" onclick={load}>更新</button>
  </div>
  {#if loading}
    <p class="px-4 py-2 text-[13px] text-gray-500 dark:text-zinc-400">読み込んでいます…</p>
  {:else if houses.length === 0}
    <p class="px-4 py-2 text-[13px] text-gray-500 dark:text-zinc-400">まだ追加で解放された家はありません。</p>
  {:else}
    <List strong inset class="!my-1">
      {#each houses as h (h.id)}
        <ListItem
          title={`${h.label}${h.isMansion ? "（豪邸）" : ""}`}
          text={h.district}
        >
          {#snippet after()}
            <button
              type="button"
              class="px-3 py-1 rounded-full bg-sky-500 text-white text-[12px] font-medium active:bg-sky-600 transition"
              onclick={() => onPin({ name: h.label, x: h.x, y: h.y })}
            >
              ピン
            </button>
          {/snippet}
        </ListItem>
      {/each}
    </List>
  {/if}
</div>
