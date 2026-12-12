<script lang="ts">
  /** ```flow の流れ図。1行が左から右への1本。スマホでは折り返す */
  import type { FlowRow } from "@hints/catalog";

  let { rows }: { rows: FlowRow[] } = $props();
</script>

<div class="rounded-[12px] bg-gray-100 dark:bg-zinc-800/70 px-3 py-3 flex flex-col gap-2.5">
  {#each rows as row}
    <div class="flex flex-wrap items-center gap-y-1.5">
      {#each row.nodes as n, i}
        {#if i > 0}
          <span class="flex flex-col items-center px-1 text-gray-400 dark:text-zinc-500">
            {#if row.edges[i - 1]}<span class="text-[10px] leading-none mb-0.5 text-sky-600 dark:text-sky-400">{row.edges[i - 1]}</span>{/if}
            <svg class="w-4 h-2.5" viewBox="0 0 20 12" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 6h16M12 1.5 17 6l-5 4.5" stroke-linecap="round" stroke-linejoin="round" /></svg>
          </span>
        {/if}
        <span class="inline-flex items-center gap-1.5 rounded-[10px] bg-white dark:bg-zinc-900 border border-gray-200 dark:border-zinc-700 px-2 py-1 text-[13px] text-gray-900 dark:text-white">
          {#if n.img}<img src={n.img} alt="" class="w-5 h-5 rounded-full object-cover" />{/if}
          {n.text}
        </span>
      {/each}
    </div>
  {/each}
</div>
