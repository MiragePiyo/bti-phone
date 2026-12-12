<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { hintDeepLink } from "../../../store/hintDeepLink";
  import { previewHintTab } from "../../../utils/preview";
  import { renderMarkdown } from "../../../utils/markdown";
  import { scrollChatToBottom } from "../../../utils/scrollChatToBottom";
  import { Page, Navbar, Tabbar, ToolbarPane, TabbarLink, Messages, Message, Searchbar, BlockTitle, List, ListItem } from "konsta/svelte";
  import { findDoc, groupedDocs, searchDocs, type HintDoc } from "@hints/catalog";
  import DocPage from "./md/DocPage.svelte";
  import Glyph from "./md/Glyph.svelte";

  /**
   * ヒントアプリ。ガイドの本文は docs/player/*.md を取り込んで表示するだけ（docs/standards/hints_docs.md）。
   * **本文をここに書かない。**ガイドを足すときは md を1本書いて pnpm build。
   * AI に聞くタブは bti_phone_hint_messages（サーバー）が正で、ここは表示するだけ。
   */

  interface ChatMessage {
    type: "sent" | "received";
    text: string;
    name: string;
    // 回答待ちのプレースホルダ（タイピングインジケータを出す）
    pending?: boolean;
  }

  // サーバー（bti_phone_hint_messages）の1行 = 質問と回答のペア
  interface HintEntry {
    id: number;
    question: string;
    answer: string | null;
    status: "pending" | "done" | "failed";
    isRead: boolean;
    createdAt: string;
  }

  let activeTab = $state<"guide" | "assistant">("guide");

  // --- ガイド ---
  const groups = groupedDocs();
  let query = $state("");
  const hits = $derived(searchDocs(query));
  let current = $state<HintDoc | null>(null);
  let history = $state<string[]>([]);

  function openDoc(id: string) {
    const doc = findDoc(id);
    if (!doc) return;
    if (current && current.id !== doc.id) history = [...history, current.id];
    current = doc;
  }

  function back() {
    const prev = history.at(-1);
    history = history.slice(0, -1);
    current = prev ? (findDoc(prev) ?? null) : null;
  }

  // AI Assistant
  //
  // 以前はこのコンポーネントのローカル状態にしか会話を持っておらず、
  // タブを切り替えただけで消えていた。さらに fetchNui の await で回答を待つため、
  // 返ってくるまでヒントアプリから離れられなかった。
  //
  // 現在はサーバー（DB）が正で、ここは表示するだけ。
  // 質問は投げっぱなしにして、回答は hints:answer イベントで後から届く。
  const GREETING: ChatMessage = {
    type: "received",
    text: "こんにちは！天界から見守るガイドです。この世界の規則やシステム、経済循環について何でも聞いてください。",
    name: "AIガイド",
  };

  let messageText = $state("");
  let entries = $state<HintEntry[]>([]);
  // 送信リクエスト自体の往復（数十ms）。回答待ちとは別物
  let sending = $state(false);
  let sendError = $state<string | null>(null);
  let chatScrollEl: HTMLDivElement | undefined = $state();

  let messages = $derived.by(() => {
    const out: ChatMessage[] = [GREETING];
    for (const e of entries) {
      out.push({ type: "sent", text: e.question, name: "あなた" });
      if (e.status === "pending") {
        out.push({ type: "received", text: "", name: "AIガイド", pending: true });
      } else {
        out.push({
          type: "received",
          text: e.answer ?? "回答を取得できませんでした。",
          name: "AIガイド",
        });
      }
    }
    return out;
  });

  // AIタブ表示中は履歴の最新（最下部）から見せる（PHONE-05 と同趣旨）
  // pending→done は件数不変なので末尾の text/pending も依存に入れる
  $effect(() => {
    if (activeTab !== "assistant") return;
    const last = messages[messages.length - 1];
    void messages.length;
    void last?.text;
    void last?.pending;
    void scrollChatToBottom(chatScrollEl);
  });

  async function loadHistory() {
    try {
      const res = await fetchNui<{ history: HintEntry[] }>("hintGetHistory", {});
      // Lua の空テーブルが {} で来る事故に備えて配列であることを必ず確認する
      entries = Array.isArray(res?.history) ? res.history : [];
    } catch {
      entries = [];
    }
  }

  async function markRead() {
    if (!entries.some((e) => !e.isRead && e.status !== "pending")) return;
    try {
      await fetchNui("hintMarkRead", {});
      entries = entries.map((e) => ({ ...e, isRead: true }));
    } catch {
      // 既読化の失敗は表示に影響しないので握りつぶす
    }
  }

  onMount(() => {
    loadHistory();
    const tab = previewHintTab();
    if (tab) activeTab = tab === "assistant" ? "assistant" : "guide";
    // 目標アプリの「ヒントを見る」など。旧ページ ID（robbery_house 等）も md の aliases で引ける
    return hintDeepLink.subscribe((pageId) => {
      if (!pageId) return;
      const doc = findDoc(pageId);
      if (doc) {
        activeTab = "guide";
        history = [];
        current = doc;
      }
      hintDeepLink.set(null);
    });
  });

  // AIタブを開いたタイミングで既読にする
  $effect(() => {
    if (activeTab === "assistant" && entries.length > 0) {
      markRead();
    }
  });

  // サーバーから回答が届いたら該当の質問を更新する。
  // アプリを閉じている間に届いたぶんは、次に開いたとき loadHistory が拾う。
  useNuiEvent<HintEntry>("hints:answer", (entry) => {
    if (!entry || typeof entry.id !== "number") return;
    const idx = entries.findIndex((e) => e.id === entry.id);
    if (idx >= 0) {
      entries[idx] = entry;
    } else {
      entries.push(entry);
    }
    if (activeTab === "assistant") markRead();
  });

  async function sendMessage() {
    const question = messageText.trim();
    if (!question || sending) return;

    sending = true;
    sendError = null;
    messageText = "";

    try {
      const res = await fetchNui<{
        ok: boolean;
        reason?: string;
        entry?: HintEntry;
      }>("hintAsk", { question });

      if (res?.ok && res.entry) {
        entries.push(res.entry);
      } else {
        // 送信自体が弾かれた（連投制限など）。入力内容は戻して再送できるようにする
        sendError = res?.reason ?? "送信に失敗しました。";
        messageText = question;
      }
    } catch {
      sendError = "通信エラーが発生しました。時間を置いて再度お試しのほどを。";
      messageText = question;
    } finally {
      sending = false;
    }
  }
</script>

<div class="h-full overflow-hidden" style="transform: translateZ(0);">
  <Page class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar">
    <div class="h-full flex flex-col min-h-0">
      {#if activeTab === "guide"}
        {#if current}
          {#key current.id}
            <DocPage
              doc={current}
              backLabel={history.length ? (findDoc(history.at(-1))?.title ?? "戻る") : "ヒント"}
              onBack={back}
              onDoc={openDoc}
            />
          {/key}
        {:else}
          <div class="flex-1 min-h-0 overflow-y-auto no-scrollbar pb-28">
            <Navbar title="ヒント" class="pt-12 sticky pb-2" />
            <Searchbar
              placeholder="ヒントを探す"
              value={query}
              onInput={(e: any) => (query = e.target.value)}
              onClear={() => (query = "")}
              disableButton={false}
            />
            {#if query.trim()}
              {#if hits.length === 0}
                <p class="py-6 px-4 text-center text-[13px] text-gray-500 dark:text-zinc-400">見つかりませんでした。別の言葉で探すか、AI に聞いてください。</p>
              {:else}
                <List strong inset class="!my-2">
                  {#each hits as h (h.doc.id + (h.anchor ?? ""))}
                    <ListItem
                      link
                      title={h.doc.title}
                      text={h.where}
                      onclick={() => openDoc(h.doc.id)}
                    />
                  {/each}
                </List>
              {/if}
            {:else}
              {#each groups as g (g.category)}
                <BlockTitle class="!mt-4 !mb-1 text-[13px]">{g.category}</BlockTitle>
                <List strong inset class="!my-2">
                  {#each g.docs as d (d.id)}
                    <ListItem
                      link
                      title={d.title}
                      text={d.summary}
                      onclick={() => openDoc(d.id)}
                    >
                      {#snippet media()}
                        <div class="w-8 h-8 shrink-0 rounded-[9px] bg-sky-500/10 flex items-center justify-center text-sky-500">
                          <Glyph name={d.icon} class="w-[18px] h-[18px]" />
                        </div>
                      {/snippet}
                    </ListItem>
                  {/each}
                </List>
              {/each}
            {/if}
          </div>
        {/if}
      {:else}
        <div class="h-full flex flex-col min-h-0 pb-24">
          <Navbar title="AI に聞く" class="pt-12 sticky pb-2" />
          <!-- チャット履歴エリア -->
          <div
            bind:this={chatScrollEl}
            class="hints-chat-messages flex-1 overflow-y-auto no-scrollbar min-h-0 p-4 space-y-4"
          >
            <Messages>
              {#each messages as msg}
                <Message type={msg.type} name={msg.name}>
                  {#snippet avatar()}
                    {#if msg.type === "received"}
                      <div
                        class="w-8 h-8 rounded-full bg-sky-100 dark:bg-sky-500/20 flex items-center justify-center text-sky-600 dark:text-sky-400"
                      >
                        <Glyph name="book" class="w-4 h-4" />
                      </div>
                    {:else}
                      <div
                        class="w-8 h-8 rounded-full bg-zinc-300 dark:bg-zinc-700 flex items-center justify-center text-zinc-600 dark:text-zinc-300"
                      >
                        <Glyph name="person" class="w-4 h-4" />
                      </div>
                    {/if}
                  {/snippet}
                  {#snippet text()}
                    {#if msg.pending}
                      <!-- 回答待ち。スマホを閉じても処理は続き、
                           届いたら通知が飛ぶのでここで待つ必要はない -->
                      <div class="flex items-center gap-1 px-1 py-0.5">
                        <span class="typing-indicator-dot"></span>
                        <span class="typing-indicator-dot"></span>
                        <span class="typing-indicator-dot"></span>
                      </div>
                    {:else if msg.type === "received"}
                      <div class="chat-markdown">
                        {@html renderMarkdown(msg.text)}
                      </div>
                    {:else}
                      {msg.text}
                    {/if}
                  {/snippet}
                </Message>
              {/each}
            </Messages>
          </div>

          <!-- チャット入力バー (Tabbarの上に固定) -->
          <div
            class="border-t border-gray-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-2 shrink-0"
          >
            {#if sendError}
              <div class="px-1 pb-2 text-xs text-red-500">{sendError}</div>
            {/if}
            <div class="flex items-center space-x-2">
              <input
                type="text"
                placeholder="質問を入力..."
                bind:value={messageText}
                onkeydown={(e) => e.key === "Enter" && sendMessage()}
                disabled={sending}
                class="flex-1 p-2 border border-gray-300 dark:border-zinc-800 rounded-xl bg-gray-50 dark:bg-zinc-900 text-sm focus:outline-none focus:border-sky-500"
              />
              <button
                onclick={sendMessage}
                disabled={sending || !messageText.trim()}
                class="px-4 py-2 bg-sky-500 text-white rounded-xl text-sm hover:bg-sky-400 disabled:opacity-50 transition"
              >
                {#if sending}
                  送信中...
                {:else}
                  送信
                {/if}
              </button>
            </div>
            <!-- 回答を待つ必要がないことを明示する。閉じても処理は続き通知が届く -->
            <div class="px-1 pt-1.5 text-[10px] text-gray-400 dark:text-zinc-500">
              回答が届くと通知でお知らせします。スマホを閉じても大丈夫です。
            </div>
          </div>
        </div>
      {/if}

      <Tabbar
        labels
        class="left-3 right-3 bottom-3 fixed w-auto!"
        bgClass="hidden"
        innerClass="h-16!"
      >
        <ToolbarPane>
          <TabbarLink active={activeTab === "guide"} onclick={() => (activeTab = "guide")} label="ガイド" colors={{ textActiveIos: "text-sky-500" }}>
            {#snippet icon()}<Glyph name="book" class="w-5 h-5" />{/snippet}
          </TabbarLink>
          <TabbarLink active={activeTab === "assistant"} onclick={() => (activeTab = "assistant")} label="AI に聞く" colors={{ textActiveIos: "text-sky-500" }}>
            {#snippet icon()}<ion-icon name="chatbubble-ellipses-outline" style="font-size: 20px;"></ion-icon>{/snippet}
          </TabbarLink>
        </ToolbarPane>
      </Tabbar>
    </div>
  </Page>
</div>

<style>
  :global(.hint-num) {
    font-weight: 600;
    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
    font-variant-numeric: tabular-nums;
    color: rgb(17 24 39);
  }
  :global(.dark .hint-num) {
    color: #fff;
  }
</style>
