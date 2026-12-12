<script lang="ts">
  import { onMount } from "svelte";
  import { Navbar } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { t } from "../../../store/i18n";
  import type { Conversation, NewMessagePush } from "./types";
  import { previewText, formatListDate } from "./types";

  interface Props {
    onOpenChat: (conv: Conversation) => void;
    onNewChat: () => void;
  }

  let { onOpenChat, onNewChat }: Props = $props();

  const PRESENCE_POLL_MS = 30000;

  let conversations = $state<Conversation[]>([]);
  let loading = $state(true);

  async function load() {
    try {
      const res = await fetchNui<Conversation[]>("getConversations");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      conversations = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load conversations:", e);
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    load();
    // オンライン状態と新着を反映するための定期リフレッシュ
    const timer = setInterval(load, PRESENCE_POLL_MS);
    return () => clearInterval(timer);
  });

  // 一覧表示中に新着メッセージが届いたら一覧を更新する。
  // グループ名変更の通知は題もその場で差し替え、続けて load() でプレビューと未読を揃える
  useNuiEvent<NewMessagePush>("messages:new", (push) => {
    const renamed = push.conversationName;
    if (renamed) {
      conversations = conversations.map((conv) =>
        conv.id === push.conversationId ? { ...conv, name: renamed } : conv,
      );
    }
    load();
  });
</script>

<div class="h-full flex flex-col min-h-0">
  <Navbar title={$t("messages")} class="ui-navbar">
    {#snippet right()}
      <button
        class="mr-2 text-brand-primary flex items-center"
        onclick={onNewChat}
        aria-label={$t("newMessage")}
      >
        <ion-icon name="create-outline" style="font-size: 24px;"></ion-icon>
      </button>
    {/snippet}
  </Navbar>

  <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-8">
    {#if loading}
      <div class="flex items-center justify-center py-16">
        <div
          class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if conversations.length === 0}
      <div
        class="flex-1 flex flex-col items-center justify-center gap-3 px-8 pt-24 text-center text-gray-400 dark:text-gray-500"
      >
        <ion-icon name="chatbubbles-outline" style="font-size: 56px;"></ion-icon>
        <p class="text-base font-semibold text-gray-500 dark:text-gray-400">
          {$t("noMessagesYet")}
        </p>
        <p class="text-sm">{$t("startNewChatHint")}</p>
      </div>
    {:else}
      <div class="px-2">
        {#each conversations as conv (conv.id)}
          <button
            class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
            onclick={() => onOpenChat(conv)}
          >
            <!-- アバター＋オンラインドット -->
            <div class="relative flex-shrink-0">
              <div
                class="w-12 h-12 rounded-full flex items-center justify-center overflow-hidden
                       {conv.isGroup
                  ? 'bg-indigo-500/15 text-indigo-500'
                  : 'bg-blue-500/15 text-blue-500'}"
              >
                {#if conv.avatar}
                  <img src={conv.avatar} alt={conv.name} class="w-full h-full object-cover" />
                {:else if conv.isGroup}
                  <ion-icon name="people" style="font-size: 24px;"></ion-icon>
                {:else}
                  <span class="font-bold text-lg">{conv.name.charAt(0)}</span>
                {/if}
              </div>
              {#if conv.isOnline}
                <span
                  class="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-green-500 border-2 border-white dark:border-black"
                ></span>
              {/if}
            </div>

            <div class="flex-1 min-w-0">
              <div class="flex items-center justify-between gap-2">
                <span class="font-semibold text-[15px] truncate">{conv.name}</span>
                {#if conv.lastMessage}
                  <span class="text-xs text-gray-400 flex-shrink-0"
                    >{formatListDate(conv.lastMessage.createdAt, $t)}</span
                  >
                {/if}
              </div>
              <div class="flex items-center justify-between gap-2 mt-0.5">
                <span class="text-sm text-gray-500 dark:text-gray-400 truncate">
                  {#if conv.isGroup && conv.lastMessage?.content}
                    {conv.lastMessage.senderName}: {previewText(conv.lastMessage, $t)}
                  {:else}
                    {previewText(conv.lastMessage, $t)}
                  {/if}
                </span>
                {#if conv.unreadCount > 0}
                  <span
                    class="flex-shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-brand-primary text-white text-xs font-semibold flex items-center justify-center"
                  >
                    {conv.unreadCount > 99 ? "99+" : conv.unreadCount}
                  </span>
                {/if}
              </div>
            </div>
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>
