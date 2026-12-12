<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import type { NewPiyotterDmPush, PiyotterDmConversation } from "./types";
  import { dmPreviewText, formatDmListDate } from "./types";

  interface Props {
    onOpenChat: (conv: PiyotterDmConversation) => void;
  }

  let { onOpenChat }: Props = $props();

  let conversations = $state<PiyotterDmConversation[]>([]);
  let loading = $state(true);

  async function load() {
    try {
      const fetched = await fetchNui<PiyotterDmConversation[]>("getPiyotterConversations");
      // Luaの空テーブル{}はJSON化するとオブジェクト{}になり配列[]と区別できないため、
      // 会話が0件の場合サーバーからは{}が返ってくる(`fetched || []`だと{}は truthy で
      // すり抜けてしまい、配列前提のロジックが壊れる)。Array.isArrayで確実に配列化する。
      conversations = Array.isArray(fetched) ? fetched : [];
    } catch (e) {
      console.error("Failed to load piyotter conversations:", e);
    } finally {
      loading = false;
    }
  }

  onMount(load);

  // 一覧表示中に新着DMが届いたら一覧を更新する
  useNuiEvent<NewPiyotterDmPush>("piyotterDm:new", () => {
    load();
  });
</script>

<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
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
      <ion-icon name="paper-plane-outline" style="font-size: 56px;"></ion-icon>
      <p class="text-base font-semibold text-gray-500 dark:text-gray-400">
        DMはまだありません
      </p>
      <p class="text-sm">相手のプロフィール画面のDMボタンから会話を始めましょう</p>
    </div>
  {:else}
    <div class="px-2">
      {#each conversations as conv (conv.id)}
        <button
          class="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
          onclick={() => onOpenChat(conv)}
        >
          <div
            class="w-12 h-12 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center overflow-hidden flex-shrink-0"
          >
            {#if conv.partnerAvatar}
              <img src={conv.partnerAvatar} alt={conv.partnerName} class="w-full h-full object-cover" />
            {:else}
              <span class="font-bold text-lg">{conv.partnerName.charAt(0)}</span>
            {/if}
          </div>

          <div class="flex-1 min-w-0">
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-[15px] truncate">{conv.partnerName}</span>
              {#if conv.lastMessage}
                <span class="text-xs text-gray-400 flex-shrink-0"
                  >{formatDmListDate(conv.lastMessage.createdAt)}</span
                >
              {/if}
            </div>
            <div class="flex items-center justify-between gap-2 mt-0.5">
              <span class="text-sm text-gray-500 dark:text-gray-400 truncate">
                {dmPreviewText(conv.lastMessage)}
              </span>
              {#if conv.unreadCount > 0}
                <span
                  class="flex-shrink-0 min-w-5 h-5 px-1.5 rounded-full bg-sky-500 text-white text-xs font-semibold flex items-center justify-center"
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
