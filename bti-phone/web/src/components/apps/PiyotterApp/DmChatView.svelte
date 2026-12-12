<script lang="ts">
  import { onMount, tick } from "svelte";
  import {
    Navbar,
    NavbarBackLink,
    Messages,
    Message,
    MessagesTitle,
    Messagebar,
    Sheet,
    Block,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { localDateKey } from "../../../utils/datetime";
  import { scrollChatToBottom } from "../../../utils/scrollChatToBottom";
  import type { NewPiyotterDmPush, PiyotterDmConversation, PiyotterDmMessage } from "./types";
  import { detectDmMediaType, formatDmDayLabel } from "./types";
  import { formatLocalTime } from "../../../utils/datetime";

  interface Props {
    conversation: PiyotterDmConversation;
    onBack: () => void;
  }

  let { conversation, onBack }: Props = $props();

  let messages = $state<PiyotterDmMessage[]>([]);
  let hasMore = $state(false);
  let loading = $state(true);
  let loadingOlder = $state(false);
  let sending = $state(false);
  let errorMsg = $state("");

  let messageText = $state("");
  let attachment = $state<{ url: string; type: "image" | "video" } | null>(null);

  let attachSheetOpen = $state(false);
  let menuSheetOpen = $state(false);
  let photos = $state<{ id: number; url: string }[]>([]);
  let loadingPhotos = $state(false);
  let attachUrlInput = $state("");

  let scrollEl: HTMLDivElement | undefined = $state();

  let canSend = $derived(!sending && (messageText.trim() !== "" || attachment !== null));

  // 日付が変わる位置に区切りタイトルを挟むための表示用リスト
  let displayItems = $derived.by(() => {
    const items: { dayLabel: string | null; message: PiyotterDmMessage }[] = [];
    let prevDay = "";
    for (const m of messages) {
      const day = m.createdAt ? localDateKey(m.createdAt) : "";
      items.push({
        dayLabel: day !== prevDay ? formatDmDayLabel(m.createdAt) : null,
        message: m,
      });
      prevDay = day;
    }
    return items;
  });

  async function scrollToBottom(smooth = false) {
    await scrollChatToBottom(scrollEl, { smooth });
  }

  async function loadMessages() {
    loading = true;
    try {
      const res = await fetchNui<{ messages: PiyotterDmMessage[]; hasMore: boolean }>(
        "getPiyotterDmMessages",
        { conversationId: conversation.id },
      );
      // Luaの空テーブル{}はJSON化するとオブジェクト{}になり配列[]と区別できないため、
      // メッセージが0件(新規会話)の場合、res.messagesが{}になり得る。
      // `res.messages || []`だと{}は truthy ですり抜け、for-of等が壊れるため
      // Array.isArrayで確実に配列化する。
      messages = Array.isArray(res.messages) ? res.messages : [];
      hasMore = !!res.hasMore;
      // loading中はメッセージ一覧が未マウントで scrollHeight≈0 になるため、
      // スピナーを外してから最下部へスクロールする（PHONE-05）
      loading = false;
      await scrollToBottom();
    } catch (e) {
      console.error("Failed to load piyotter dm messages:", e);
      loading = false;
    }
  }

  async function loadOlder() {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    loadingOlder = true;
    const prevHeight = scrollEl?.scrollHeight ?? 0;
    const prevTop = scrollEl?.scrollTop ?? 0;
    try {
      const res = await fetchNui<{ messages: PiyotterDmMessage[]; hasMore: boolean }>(
        "getPiyotterDmMessages",
        { conversationId: conversation.id, beforeId: messages[0].id },
      );
      const olderMessages = Array.isArray(res.messages) ? res.messages : [];
      messages = [...olderMessages, ...messages];
      hasMore = !!res.hasMore;
      await tick();
      if (scrollEl) scrollEl.scrollTop = scrollEl.scrollHeight - prevHeight + prevTop;
    } catch (e) {
      console.error("Failed to load older dm messages:", e);
    } finally {
      loadingOlder = false;
    }
  }

  async function send() {
    if (!canSend) return;
    sending = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; result?: PiyotterDmMessage | string }>(
        "sendPiyotterDm",
        {
          conversationId: conversation.id,
          content: messageText.trim(),
          mediaUrl: attachment?.url ?? null,
          mediaType: attachment?.type ?? null,
        },
      );
      if (res.success && typeof res.result === "object") {
        messages = [...messages, res.result];
        messageText = "";
        attachment = null;
        await scrollToBottom(true);
      } else {
        errorMsg = typeof res.result === "string" ? res.result : "送信に失敗しました";
      }
    } catch (e) {
      console.error("Failed to send piyotter dm:", e);
      errorMsg = "送信に失敗しました";
    } finally {
      sending = false;
    }
  }

  // Enter で送信（Shift+Enter は改行のまま）
  function onKeydownCapture(e: KeyboardEvent) {
    if (e.key === "Enter" && !e.shiftKey && e.target instanceof HTMLTextAreaElement) {
      e.preventDefault();
      send();
    }
  }

  async function openAttachSheet() {
    attachSheetOpen = true;
    attachUrlInput = "";
    loadingPhotos = true;
    try {
      const res = await fetchNui<{ id: number; url: string }[]>("getPhotos");
      photos = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load photos:", e);
    } finally {
      loadingPhotos = false;
    }
  }

  function attachPhoto(url: string) {
    attachment = { url, type: "image" };
    attachSheetOpen = false;
  }

  function attachFromUrl() {
    const url = attachUrlInput.trim();
    if (!url) return;
    attachment = { url, type: detectDmMediaType(url) };
    attachSheetOpen = false;
  }

  async function deleteConversation() {
    try {
      const res = await fetchNui<{ success: boolean }>("leavePiyotterDm", {
        conversationId: conversation.id,
      });
      if (res.success) {
        menuSheetOpen = false;
        onBack();
      }
    } catch (e) {
      console.error("Failed to delete piyotter dm:", e);
    }
  }

  // チャット表示中の新着受信: 自分の会話なら追記する（既読はサーバー側でメッセージ取得時に処理済みのため
  // ここでは追記のみ。ページを開いたまま受信し続ける間は都度既読状態になる想定）
  useNuiEvent<NewPiyotterDmPush>("piyotterDm:new", async (push) => {
    if (push.conversationId !== conversation.id) return;
    messages = [...messages, push.message];
    await scrollToBottom(true);
  });

  onMount(() => {
    loadMessages();
  });
</script>

<!-- fixed 要素(Messagebar・Sheetの半透明背景等)の containing block を、スマホの実際の表示可能領域に限定する
     ラッパー。konstaの固定配置ノウハウはMessagesApp/ChatView.svelteと同じ -->
<div class="h-full overflow-hidden no-scrollbar" style="transform: translateZ(0);">
  <div
    class="h-full flex flex-col min-h-0"
    onkeydowncapture={onKeydownCapture}
    role="presentation"
  >
    <Navbar title={conversation.partnerName} class="pt-12 sticky pb-2">
      {#snippet left()}
        <NavbarBackLink text="戻る" onclick={onBack} />
      {/snippet}
      {#snippet subtitle()}
        {#if conversation.partnerId}
          <span class="text-xs">@{conversation.partnerId}</span>
        {/if}
      {/snippet}
      {#snippet right()}
        <button
          class="mr-2 text-sky-500 flex items-center"
          onclick={() => (menuSheetOpen = true)}
          aria-label="会話メニュー"
        >
          <ion-icon name="ellipsis-horizontal-circle-outline" style="font-size: 24px;"></ion-icon>
        </button>
      {/snippet}
    </Navbar>

    <!-- メッセージ一覧 -->
    <div bind:this={scrollEl} class="flex-1 overflow-y-auto no-scrollbar min-h-0 px-2 pb-36">
      {#if loading}
        <div class="flex items-center justify-center py-16">
          <div
            class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else}
        {#if hasMore}
          <div class="flex justify-center pt-3">
            <button
              class="text-xs text-sky-500 px-3 py-1.5 rounded-full bg-sky-500/10"
              onclick={loadOlder}
              disabled={loadingOlder}
            >
              {loadingOlder ? "読み込み中..." : "過去のメッセージを読み込む"}
            </button>
          </div>
        {/if}

        <Messages>
          {#each displayItems as item (item.message.id)}
            {#if item.dayLabel}
              <MessagesTitle><b>{item.dayLabel}</b></MessagesTitle>
            {/if}
            {#if item.message.isMine}
              <Message type="sent" textFooter={formatLocalTime(item.message.createdAt)}>
                {#snippet text()}
                  {#if item.message.mediaUrl}
                    {#if item.message.mediaType === "video"}
                      <!-- svelte-ignore a11y_media_has_caption -->
                      <video
                        src={item.message.mediaUrl}
                        controls
                        playsinline
                        class="rounded-xl my-1 max-w-full max-h-64"
                      ></video>
                    {:else}
                      <img
                        src={item.message.mediaUrl}
                        alt="添付画像"
                        class="rounded-xl my-1 max-w-full max-h-64 object-contain"
                      />
                    {/if}
                  {/if}
                  {#if item.message.content}
                    <span class="whitespace-pre-wrap">{item.message.content}</span>
                  {/if}
                {/snippet}
              </Message>
            {:else}
              <Message type="received" textFooter={formatLocalTime(item.message.createdAt)}>
                {#snippet avatar()}
                  <div
                    class="w-8 h-8 rounded-full bg-sky-500/15 text-sky-500 flex items-center justify-center font-bold text-xs overflow-hidden"
                  >
                    {#if conversation.partnerAvatar}
                      <img
                        src={conversation.partnerAvatar}
                        alt={conversation.partnerName}
                        class="w-full h-full object-cover"
                      />
                    {:else}
                      <span>{conversation.partnerName.charAt(0)}</span>
                    {/if}
                  </div>
                {/snippet}
                {#snippet text()}
                  {#if item.message.mediaUrl}
                    {#if item.message.mediaType === "video"}
                      <!-- svelte-ignore a11y_media_has_caption -->
                      <video
                        src={item.message.mediaUrl}
                        controls
                        playsinline
                        class="rounded-xl my-1 max-w-full max-h-64"
                      ></video>
                    {:else}
                      <img
                        src={item.message.mediaUrl}
                        alt="添付画像"
                        class="rounded-xl my-1 max-w-full max-h-64 object-contain"
                      />
                    {/if}
                  {/if}
                  {#if item.message.content}
                    <span class="whitespace-pre-wrap">{item.message.content}</span>
                  {/if}
                {/snippet}
              </Message>
            {/if}
          {/each}
        </Messages>

        {#if errorMsg}
          <p class="text-xs text-red-500 text-center py-1">{errorMsg}</p>
        {/if}
      {/if}
    </div>

    <!-- 添付プレビュー（入力バーの上に重ねる） -->
    {#if attachment}
      <div
        class="fixed left-6 right-6 bottom-20 z-30 mx-2 px-3 py-2 rounded-xl bg-gray-100 dark:bg-neutral-900 border border-gray-200 dark:border-white/10 flex items-center gap-3 no-scrollbar"
      >
        {#if attachment.type === "video"}
          <div
            class="w-12 h-12 rounded-lg bg-black/80 text-white flex items-center justify-center flex-shrink-0"
          >
            <ion-icon name="videocam" style="font-size: 20px;"></ion-icon>
          </div>
        {:else}
          <img src={attachment.url} alt="添付プレビュー" class="w-12 h-12 rounded-lg object-cover flex-shrink-0" />
        {/if}
        <span class="flex-1 text-xs text-gray-500 dark:text-gray-400 truncate">
          {attachment.type === "video" ? "動画を添付" : "画像を添付"}
        </span>
        <button
          class="w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center flex-shrink-0"
          onclick={() => (attachment = null)}
          aria-label="添付を削除"
        >
          <ion-icon name="close" style="font-size: 16px;"></ion-icon>
        </button>
      </div>
    {/if}

    <!-- 入力バー -->
    <Messagebar class="fixed bottom-0 z-20 no-scrollbar" placeholder="メッセージ" bind:value={messageText}>
      {#snippet left()}
        <button class="text-sky-500 flex items-center px-1" onclick={openAttachSheet} aria-label="画像・動画を添付">
          <ion-icon name="image-outline" style="font-size: 24px;"></ion-icon>
        </button>
      {/snippet}
      {#snippet right()}
        <button
          class="flex items-center px-1 {canSend ? 'text-sky-500' : 'text-gray-400 opacity-50'}"
          onclick={send}
          disabled={!canSend}
          aria-label="送信"
        >
          <ion-icon name="arrow-up-circle" style="font-size: 28px;"></ion-icon>
        </button>
      {/snippet}
    </Messagebar>
  </div>

  <!-- 添付選択シート（写真アプリのギャラリー or URL入力） -->
  <Sheet
    class="rounded-t-2xl {attachSheetOpen ? '' : 'invisible'}"
    opened={attachSheetOpen}
    onBackdropClick={() => (attachSheetOpen = false)}
  >
    <div class="p-4 pb-6 max-h-96 overflow-y-auto no-scrollbar">
      <p class="text-sm font-semibold text-gray-900 dark:text-white mb-3">画像・動画を添付</p>

      <div class="flex items-center gap-2 mb-4">
        <input
          type="text"
          bind:value={attachUrlInput}
          placeholder="画像・動画のURLを入力"
          class="flex-1 px-3 py-2 rounded-lg bg-gray-100 dark:bg-neutral-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
        />
        <button
          class="px-3 py-2 rounded-lg bg-sky-500 text-white text-sm font-semibold disabled:opacity-40"
          onclick={attachFromUrl}
          disabled={attachUrlInput.trim() === ""}
        >
          添付
        </button>
      </div>

      <p class="text-xs text-gray-400 dark:text-gray-500 mb-2">写真から選択</p>
      {#if loadingPhotos}
        <div class="flex items-center justify-center py-8">
          <div
            class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else if photos.length === 0}
        <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
          写真がありません。先にカメラアプリで撮影してください。
        </Block>
      {:else}
        <div class="grid grid-cols-3 gap-1">
          {#each photos as photo (photo.id)}
            <button
              class="aspect-square overflow-hidden bg-gray-200 dark:bg-neutral-800 rounded"
              onclick={() => attachPhoto(photo.url)}
            >
              <img src={photo.url} alt="写真" class="w-full h-full object-cover" />
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </Sheet>

  <!-- 会話メニューシート -->
  <Sheet
    class="rounded-t-2xl {menuSheetOpen ? '' : 'invisible'}"
    opened={menuSheetOpen}
    onBackdropClick={() => (menuSheetOpen = false)}
  >
    <div class="p-4 pb-8">
      <p class="flex items-center gap-1 text-sm font-semibold text-gray-900 dark:text-white mb-3">
        <span>{conversation.partnerName}</span>
        {#if conversation.partnerOfficial}
          <ion-icon
            name="checkmark-circle"
            class="text-sky-500 text-[15px] shrink-0"
            role="img"
            aria-label="公式"
            title="公式"
          ></ion-icon>
        {/if}
      </p>
      <button
        class="w-full py-2.5 rounded-xl bg-red-500/10 text-red-500 text-sm font-semibold"
        onclick={deleteConversation}
      >
        会話を削除
      </button>
    </div>
  </Sheet>
</div>
