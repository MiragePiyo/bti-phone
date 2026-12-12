<script lang="ts">
  import { Navbar, NavbarBackLink, BlockTitle, List, ListItem, Sheet } from "konsta/svelte";
  import { findDoc, searchDocs, GLOSSARY_BY_ID, ITEMS, type Block, type HintDoc, type Place } from "@hints/catalog";
  import { fetchNui } from "../../../../utils/fetchNui";
  import Glyph from "./Glyph.svelte";
  import RichLine from "./RichLine.svelte";
  import MathBlock from "./MathBlock.svelte";
  import FlowView from "./FlowView.svelte";

  /** 囲みの種類ごとの見出しと色（> [!注意] など。hints_docs.md §3-5） */
  const CALLOUT = {
    tip: { label: "コツ", box: "border-sky-500 bg-sky-500/10 dark:bg-sky-500/15", text: "text-sky-600 dark:text-sky-400" },
    warn: { label: "注意", box: "border-amber-500 bg-amber-500/10 dark:bg-amber-500/15", text: "text-amber-700 dark:text-amber-400" },
    example: { label: "例", box: "border-gray-400 bg-gray-500/10 dark:bg-zinc-700/40", text: "text-gray-600 dark:text-zinc-300" },
  } as const;
  import HouseUnlocks from "./HouseUnlocks.svelte";

  /**
   * ヒントの文書1本（スマホ）。本文は docs/player/*.md（docs/standards/hints_docs.md §4-4）。
   * 節ごとのカード・目次・場所のピン・関連する文書。用語とアイテムは押すと konsta Sheet。
   */
  interface Props {
    doc: HintDoc;
    backLabel: string;
    onBack: () => void;
    onDoc: (id: string) => void;
  }

  let { doc, backLabel, onBack, onDoc }: Props = $props();

  let scrollEl: HTMLDivElement | undefined = $state();
  let toast = $state<string | null>(null);
  let toastTimer: ReturnType<typeof setTimeout> | undefined;

  let tocExpanded = $state(false);

  type SheetTarget = { kind: "term"; id: string } | { kind: "item"; id: string };
  let activeSheet = $state<SheetTarget | null>(null);
  let imgError = $state(false);

  const related = $derived(doc.related.map((id) => findDoc(id)).filter((d): d is HintDoc => !!d && !d.hidden));

  const activeTerm = $derived(activeSheet?.kind === "term" ? GLOSSARY_BY_ID[activeSheet.id] : undefined);
  const activeItem = $derived(activeSheet?.kind === "item" ? ITEMS[activeSheet.id] : undefined);

  const sheetRelatedDocs = $derived.by(() => {
    if (activeSheet?.kind === "term" && activeTerm) {
      const hits = searchDocs(activeTerm.names[0]);
      return hits.filter((h) => h.doc.id !== doc.id).slice(0, 3);
    }
    if (activeSheet?.kind === "item" && activeItem) {
      const hits = searchDocs(activeItem.name);
      return hits.filter((h) => h.doc.id !== doc.id).slice(0, 3);
    }
    return [];
  });

  function openSheet(kind: "term" | "item", id: string) {
    imgError = false;
    activeSheet = { kind, id };
  }

  function closeSheet() {
    activeSheet = null;
  }

  function jump(anchor: string) {
    if (!scrollEl) return;
    const target = scrollEl.querySelector<HTMLElement>(`#hint-${anchor}`);
    if (!target) return;
    const navbar = scrollEl.querySelector<HTMLElement>(".k-navbar");
    const navbarHeight = navbar?.offsetHeight ?? 100;
    const top = Math.max(0, target.offsetTop - navbarHeight - 8);
    scrollEl.scrollTo({ top, behavior: "smooth" });
  }

  function say(text: string) {
    toast = text;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => (toast = null), 2600);
  }

  async function pin(p: Place) {
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("setGPS", { x: p.x, y: p.y });
      say(res?.success ? `${p.name}にピンを立てました` : res?.message || "ピンを立てられませんでした");
    } catch {
      say("ピンを立てられませんでした");
    }
  }
</script>

{#snippet blocks(list: Block[], isStep: boolean)}
  {#each list as b}
    {#if b.t === "p" && !isStep}
      <!-- md は検索のため1行1文。画面では改行せず1つの段落として流す -->
      <p class="text-[14.5px] leading-[1.75] text-gray-700 dark:text-zinc-300">
        {#each b.lines as line}<RichLine parts={line} onTip={openSheet} {onDoc} />{/each}
      </p>
    {:else if b.t === "p"}
      <!-- 手順の節は1文＝1手順なので番号を振って並べる -->
      <div class="flex flex-col gap-[6px]">
        {#each b.lines as line, idx}
          <div class="flex items-start gap-2.5">
            {#if isStep}
              <span class="w-[18px] h-[18px] shrink-0 mt-[3px] rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-semibold flex items-center justify-center">
                {idx + 1}
              </span>
            {:else}
              <span class="w-[5px] h-[5px] shrink-0 mt-[9px] rounded-full bg-gray-400 dark:bg-zinc-500"></span>
            {/if}
            <div class="min-w-0 flex-1 text-[14.5px] leading-[1.65] text-gray-700 dark:text-zinc-300">
              <RichLine parts={line} onTip={openSheet} {onDoc} />
            </div>
          </div>
        {/each}
      </div>
    {:else if b.t === "list"}
      <div class="flex flex-col gap-[6px]">
        {#each b.items as it, i}
          <div class="flex items-start gap-2.5">
            {#if b.ordered}
              <span class="w-[18px] h-[18px] shrink-0 mt-[3px] rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[10px] font-semibold flex items-center justify-center">
                {i + 1}
              </span>
            {:else}
              <span class="w-[5px] h-[5px] shrink-0 mt-[9px] rounded-full bg-gray-400 dark:bg-zinc-500"></span>
            {/if}
            <div class="min-w-0 flex-1 text-[14.5px] leading-[1.65] text-gray-700 dark:text-zinc-300">
              <RichLine parts={it} onTip={openSheet} {onDoc} />
            </div>
          </div>
        {/each}
      </div>
    {:else if b.t === "table"}
      <div class="relative rounded-[12px] border border-gray-200 dark:border-zinc-800 overflow-hidden">
        <div class="overflow-x-auto no-scrollbar">
          <table class="w-full text-[13px] border-collapse">
            <thead class="bg-gray-100/80 dark:bg-zinc-800/80 text-gray-600 dark:text-zinc-400 border-b border-gray-200 dark:border-zinc-800">
              <tr>
                {#each b.head as c}
                  <th class="text-left font-medium px-3 py-2 whitespace-nowrap">
                    <RichLine parts={c} onTip={openSheet} {onDoc} />
                  </th>
                {/each}
              </tr>
            </thead>
            <tbody class="divide-y divide-gray-100 dark:divide-zinc-800">
              {#each b.rows as r}
                <tr class="hover:bg-gray-50/50 dark:hover:bg-zinc-800/30">
                  {#each r as c}
                    <td class="px-3 py-2 align-top text-gray-700 dark:text-zinc-300 whitespace-nowrap">
                      <RichLine parts={c} onTip={openSheet} {onDoc} />
                    </td>
                  {/each}
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
        <div class="pointer-events-none absolute right-0 top-0 bottom-0 w-4 bg-gradient-to-l from-black/5 dark:from-white/5"></div>
      </div>
    {:else if b.t === "tip"}
      {@const c = CALLOUT[b.kind]}
      <div class="rounded-xl border-l-[3px] {c.box} p-3.5 flex flex-col gap-2">
        <div class="flex items-center gap-1.5 {c.text} font-semibold text-[13px]">
          <svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path stroke-linecap="round" stroke-linejoin="round" d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
          </svg>
          <span>{c.label}</span>
        </div>
        <p class="text-[14.5px] leading-[1.75] text-gray-700 dark:text-zinc-300">
          {#each b.lines as line}<RichLine parts={line} onTip={openSheet} {onDoc} />{/each}
        </p>
      </div>
    {:else if b.t === "figure"}
      <figure class="flex flex-col items-center gap-1.5">
        {#if b.src}<img src={b.src} alt={b.alt} class="max-w-full max-h-[260px] rounded-[12px]" />{/if}
        {#if b.alt}<figcaption class="text-[12px] text-gray-500 dark:text-zinc-400">{b.alt}</figcaption>{/if}
      </figure>
    {:else if b.t === "media"}
      <div class="flex items-start gap-3">
        {#if b.src}<img src={b.src} alt={b.alt} class="w-11 h-11 shrink-0 rounded-full object-cover bg-slate-800" />{/if}
        <div class="min-w-0">
          {#if b.alt}<p class="text-[14.5px] font-semibold text-gray-900 dark:text-white leading-snug">{b.alt}</p>{/if}
          <p class="text-[14px] leading-[1.7] text-gray-700 dark:text-zinc-300">
            {#each b.lines as line}<RichLine parts={line} onTip={openSheet} {onDoc} />{/each}
          </p>
        </div>
      </div>
    {:else if b.t === "math"}
      <MathBlock tex={b.tex} />
    {:else if b.t === "flow"}
      <FlowView rows={b.rows} />
    {:else if b.t === "h3"}
      <h3 class="text-[14px] font-semibold text-gray-900 dark:text-white pt-1">
        {b.text}
      </h3>
    {/if}
  {/each}
{/snippet}

<div class="relative h-full flex flex-col min-h-0">
  <div
    bind:this={scrollEl}
    class="relative flex-1 min-h-0 overflow-y-auto no-scrollbar pb-28 flex flex-col gap-3 [&>*]:shrink-0"
  >
    <Navbar title={doc.title} class="pt-12 sticky pb-2">
      {#snippet left()}
        <NavbarBackLink text={backLabel} showText={true} onclick={onBack} />
      {/snippet}
    </Navbar>
    <!-- 文書の頭 -->
    <header class="flex items-center gap-3 pt-1 px-4">
      <div class="w-11 h-11 shrink-0 rounded-[12px] bg-white dark:bg-zinc-900 flex items-center justify-center text-sky-500 shadow-sm border border-gray-200/50 dark:border-zinc-800">
        <Glyph name={doc.icon} class="w-6 h-6" />
      </div>
      <div class="min-w-0 flex-1">
        <p class="text-[12px] text-gray-500 dark:text-zinc-400 font-medium">
          {doc.category}{doc.altNames ? `・${doc.altNames}` : ""}
        </p>
        <h1 class="text-[22px] font-bold leading-tight text-gray-900 dark:text-white">
          {doc.title}
        </h1>
      </div>
    </header>

    <div class="px-4">
      <p class="text-[15px] leading-relaxed text-gray-800 dark:text-zinc-200">
        {doc.summary}
      </p>
    </div>

    {#if doc.intro.length}
      <div class="px-4 flex flex-col gap-3">
        {@render blocks(doc.intro, false)}
      </div>
    {/if}

    <!-- 目次（横に流さず折り返す。4つを超えたら2行で切り「すべて表示」） -->
    {#if doc.sections.length > 1}
      {@const visibleSections = (!tocExpanded && doc.sections.length > 4) ? doc.sections.slice(0, 4) : doc.sections}
      <nav class="px-4 flex flex-wrap gap-2 items-center" aria-label="目次">
        {#each visibleSections as s (s.anchor)}
          <button
            type="button"
            class="px-3 py-1.5 rounded-full bg-white dark:bg-zinc-900 text-[12px] font-medium text-gray-700 dark:text-zinc-300 border border-gray-200/80 dark:border-zinc-800 shadow-sm active:scale-95 transition-all text-left"
            onclick={() => jump(s.anchor)}
          >
            {s.headingLead ? s.heading.slice(s.headingLead.length).replace(/^[のでと]/, "") : s.heading}
          </button>
        {/each}
        {#if doc.sections.length > 4}
          <button
            type="button"
            class="px-3 py-1.5 rounded-full bg-sky-50 dark:bg-sky-950/40 text-[12px] font-semibold text-sky-600 dark:text-sky-400 border border-sky-200/80 dark:border-sky-800/60 shadow-sm active:scale-95 transition-all"
            onclick={() => (tocExpanded = !tocExpanded)}
          >
            {tocExpanded ? "閉じる" : `すべて表示 (+${doc.sections.length - 4})`}
          </button>
        {/if}
      </nav>
    {/if}

    <!-- 節ごとのカード -->
    <div class="px-4 flex flex-col gap-3">
      {#each doc.sections as s (s.anchor)}
        {@const isStep = s.heading.includes("手順")}
        <section id="hint-{s.anchor}" class="rounded-[16px] bg-white dark:bg-zinc-900 p-4 flex flex-col gap-3 scroll-mt-2 border border-gray-200/40 dark:border-zinc-800/80 shadow-sm">
          <h2 class="text-[16px] font-semibold leading-snug text-gray-900 dark:text-white">
            {#if s.headingLead}
              <span class="text-gray-400 dark:text-zinc-500 font-medium">{s.headingLead}</span>{s.heading.slice(s.headingLead.length)}
            {:else}
              {s.heading}
            {/if}
          </h2>
          {@render blocks(s.blocks, isStep)}
        </section>
      {/each}
    </div>

    <!-- 動く部品 -->
    {#if doc.widgets.includes("house_unlocks")}
      <HouseUnlocks onPin={pin} />
    {/if}

    <!-- 場所 -->
    {#if doc.places.length}
      <div>
        <BlockTitle class="!mt-4 !mb-1 text-[13px]">場所</BlockTitle>
        <List strong inset class="!my-1">
          {#each doc.places as pl}
            <ListItem title={pl.name} text={pl.note}>
              {#snippet after()}
                <button
                  type="button"
                  class="px-3 py-1 rounded-full bg-sky-500 text-white text-[12px] font-medium active:bg-sky-600 transition"
                  onclick={() => pin(pl)}
                >
                  ピン
                </button>
              {/snippet}
            </ListItem>
          {/each}
        </List>
      </div>
    {/if}

    <!-- 関連するヒント -->
    {#if related.length}
      <div>
        <BlockTitle class="!mt-4 !mb-1 text-[13px]">関連するヒント</BlockTitle>
        <List strong inset class="!my-1">
          {#each related as r (r.id)}
            <ListItem
              link
              title={r.title}
              text={r.summary}
              onclick={() => onDoc(r.id)}
            >
              {#snippet media()}
                <div class="w-8 h-8 rounded-[9px] bg-sky-500/10 flex items-center justify-center text-sky-500">
                  <Glyph name={r.icon} class="w-[18px] h-[18px]" />
                </div>
              {/snippet}
            </ListItem>
          {/each}
        </List>
      </div>
    {/if}
  </div>

  <!-- 用語・アイテム押下時の Sheet（浮くツールチップを廃止） -->
  <Sheet
    opened={activeSheet !== null}
    onBackdropClick={closeSheet}
    class="rounded-t-3xl bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 shadow-2xl max-h-[85vh] overflow-y-auto no-scrollbar z-50 {activeSheet ? '' : 'invisible'}"
  >
    <div class="px-5 pt-3 pb-8 flex flex-col gap-3">
      <!-- ハンドルバー -->
      <div class="w-10 h-1 rounded-full bg-gray-300 dark:bg-zinc-700 mx-auto mb-2 shrink-0"></div>

      {#if activeSheet?.kind === "term" && activeTerm}
        <div class="flex items-center gap-2">
          <span class="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-600 dark:text-sky-400 text-[11px] font-semibold">
            用語
          </span>
          {#if activeTerm.names.length > 1}
            <span class="text-[12px] text-gray-400 dark:text-zinc-500">
              {activeTerm.names.slice(1).join("・")}
            </span>
          {/if}
        </div>
        <h3 class="text-[20px] font-bold text-gray-900 dark:text-white leading-tight">
          {activeTerm.names[0]}
        </h3>
        <p class="text-[14.5px] leading-[1.65] text-gray-700 dark:text-zinc-300">
          {activeTerm.definition}
        </p>

        {#if sheetRelatedDocs.length}
          <div class="pt-2 border-t border-gray-100 dark:border-zinc-800">
            <p class="text-[12px] font-medium text-gray-400 dark:text-zinc-500 mb-1.5">登場するヒント</p>
            <div class="flex flex-col gap-1.5">
              {#each sheetRelatedDocs as rel}
                <button
                  type="button"
                  class="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800/60 text-left active:bg-gray-100 dark:active:bg-zinc-800 transition"
                  onclick={() => {
                    const targetId = rel.doc.id;
                    closeSheet();
                    onDoc(targetId);
                  }}
                >
                  <div class="min-w-0 flex-1">
                    <p class="text-[13px] font-medium text-gray-900 dark:text-white">{rel.doc.title}</p>
                    <p class="text-[11px] text-gray-500 dark:text-zinc-400 truncate">{rel.doc.summary}</p>
                  </div>
                  <svg class="w-4 h-4 text-gray-400 dark:text-zinc-500 shrink-0 ml-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
              {/each}
            </div>
          </div>
        {/if}
      {:else if activeSheet?.kind === "item" && activeItem}
        <div class="flex items-start gap-4">
          <div class="w-16 h-16 shrink-0 rounded-2xl bg-amber-500/10 dark:bg-amber-500/20 flex items-center justify-center p-2 border border-amber-500/20">
            {#if !imgError}
              <img
                src="nui://ox_inventory/web/images/{activeItem.id}.png"
                alt={activeItem.name}
                class="w-full h-full object-contain"
                onerror={() => (imgError = true)}
              />
            {:else}
              <svg class="w-8 h-8 text-amber-600 dark:text-amber-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path stroke-linecap="round" stroke-linejoin="round" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
              </svg>
            {/if}
          </div>
          <div class="min-w-0 flex-1">
            <span class="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-400 text-[11px] font-semibold">
              アイテム
            </span>
            <h3 class="text-[20px] font-bold text-gray-900 dark:text-white leading-tight mt-1">
              {activeItem.name}
            </h3>
          </div>
        </div>

        <p class="text-[14.5px] leading-[1.65] text-gray-700 dark:text-zinc-300">
          {activeItem.detail || activeItem.desc}
        </p>

        <div class="rounded-xl bg-gray-50 dark:bg-zinc-800/60 p-3 text-[13px] grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 border border-gray-100 dark:border-zinc-800/80">
          {#if activeItem.source}
            <dt class="text-gray-400 dark:text-zinc-500 font-medium">入手先</dt>
            <dd class="text-gray-800 dark:text-zinc-200">{activeItem.source}</dd>
          {/if}
          {#if activeItem.price}
            <dt class="text-gray-400 dark:text-zinc-500 font-medium">値段</dt>
            <dd class="text-gray-800 dark:text-zinc-200 font-mono">{activeItem.price}</dd>
          {/if}
          {#if activeItem.weight != null}
            <dt class="text-gray-400 dark:text-zinc-500 font-medium">重さ</dt>
            <dd class="text-gray-800 dark:text-zinc-200 font-mono">{activeItem.weight} kg</dd>
          {/if}
        </div>

        {#if activeItem.tips}
          <div class="rounded-xl border-l-[3px] border-amber-500 bg-amber-500/10 dark:bg-amber-500/15 p-3">
            <p class="text-[12px] font-semibold text-amber-700 dark:text-amber-400 mb-0.5">{activeItem.tips.title}</p>
            <p class="text-[13px] text-gray-700 dark:text-zinc-300">{activeItem.tips.text}</p>
          </div>
        {/if}

        {#if sheetRelatedDocs.length}
          <div class="pt-2 border-t border-gray-100 dark:border-zinc-800">
            <p class="text-[12px] font-medium text-gray-400 dark:text-zinc-500 mb-1.5">関連するヒント</p>
            <div class="flex flex-col gap-1.5">
              {#each sheetRelatedDocs as rel}
                <button
                  type="button"
                  class="flex items-center justify-between p-2.5 rounded-xl bg-gray-50 dark:bg-zinc-800/60 text-left active:bg-gray-100 dark:active:bg-zinc-800 transition"
                  onclick={() => {
                    const targetId = rel.doc.id;
                    closeSheet();
                    onDoc(targetId);
                  }}
                >
                  <div class="min-w-0 flex-1">
                    <p class="text-[13px] font-medium text-gray-900 dark:text-white">{rel.doc.title}</p>
                    <p class="text-[11px] text-gray-500 dark:text-zinc-400 truncate">{rel.doc.summary}</p>
                  </div>
                  <svg class="w-4 h-4 text-gray-400 dark:text-zinc-500 shrink-0 ml-2" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 5l7 7-7 7" /></svg>
                </button>
              {/each}
            </div>
          </div>
        {/if}
      {/if}
    </div>
  </Sheet>

  {#if toast}
    <div class="absolute left-1/2 -translate-x-1/2 bottom-6 z-50 px-4 py-2 rounded-full bg-gray-900/90 dark:bg-zinc-700/95 text-white text-[13px] whitespace-nowrap shadow-lg">
      {toast}
    </div>
  {/if}
</div>
