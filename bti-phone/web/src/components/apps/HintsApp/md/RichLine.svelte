<script lang="ts">
  import type { Inline } from "@hints/catalog";

  /** 本文の1行（スマホ）。用語・アイテムは押すとシート、リンクは文書を開く */
  interface Props {
    parts: Inline[];
    onTip: (kind: "term" | "item", id: string) => void;
    onDoc: (id: string) => void;
  }

  let { parts, onTip, onDoc }: Props = $props();
</script>

{#each parts as p}{#if p.t === "text"}{p.s}{:else if p.t === "strong"}<strong class="font-semibold text-gray-900 dark:text-white">{p.s}</strong>{:else if p.t === "num"}<span class="hint-num">{p.s}</span>{:else if p.t === "link"}<button
      type="button"
      class="hint-link inline-flex items-center gap-0.5 text-sky-500 hover:text-sky-400 font-medium active:opacity-75 transition-opacity"
      onclick={() => onDoc(p.doc)}
    ><span>{p.s}</span><svg class="w-3 h-3 text-sky-500 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg></button>{:else if p.t === "term"}<button
      type="button"
      class="hint-term underline decoration-dotted decoration-sky-500 underline-offset-4 text-inherit font-medium active:text-sky-500 transition-colors"
      onclick={(e) => {
        e.stopPropagation();
        onTip("term", p.id);
      }}>{p.s}</button>{:else if p.t === "img"}{#if p.src}<img src={p.src} alt={p.alt} class="inline-block w-[1.6em] h-[1.6em] mx-[0.2em] align-[-0.45em] rounded-full object-cover" />{:else}{p.alt}{/if}{:else if p.t === "item"}<button
      type="button"
      class="hint-item inline-flex items-center gap-1 px-1.5 py-0.5 rounded-[6px] bg-amber-500/15 dark:bg-amber-500/25 text-amber-800 dark:text-amber-300 font-medium text-[13px] leading-tight align-baseline my-0.5 active:opacity-75 transition-opacity"
      onclick={(e) => {
        e.stopPropagation();
        onTip("item", p.id);
      }}><svg class="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg><span>{p.s}</span></button>{/if}{/each}
