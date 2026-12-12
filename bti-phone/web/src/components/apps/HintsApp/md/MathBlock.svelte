<script module lang="ts">
  type Katex = typeof import("katex").default;
  let katexPromise: Promise<Katex> | null = null;

  function loadKatex() {
    if (!katexPromise) {
      katexPromise = Promise.all([
        import("katex"),
        import("katex/dist/katex.min.css"),
      ]).then(([mod]) => mod.default);
    }
    return katexPromise;
  }

  function renderMath(katex: Katex, tex: string) {
    try {
      return katex.renderToString(tex, {
        displayMode: true,
        throwOnError: false,
        output: "html",
      });
    } catch {
      return "";
    }
  }
</script>

<script lang="ts">
  /** ```math の囲み（KaTeX）。書き間違いは赤い文字でそのまま出す（画面は止めない） */
  let { tex }: { tex: string } = $props();
</script>

<div class="rounded-[12px] bg-gray-100 dark:bg-zinc-800/70 px-3 py-2.5 overflow-x-auto no-scrollbar text-gray-900 dark:text-white text-[13px]">
  {#await loadKatex()}
    <div class="min-h-[1.5em]"></div>
  {:then katex}
    {@const html = renderMath(katex, tex)}
    {#if html}{@html html}{:else}<code class="text-red-500 text-[12px]">{tex}</code>{/if}
  {:catch}
    <code class="text-red-500 text-[12px]">{tex}</code>
  {/await}
</div>
