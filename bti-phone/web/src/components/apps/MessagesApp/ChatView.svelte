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
    Dialog,
    DialogButton,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { localDateKey } from "../../../utils/datetime";
  import { scrollChatToBottom } from "../../../utils/scrollChatToBottom";
  import { t } from "../../../store/i18n";
  import type {
    ChatMessage,
    Conversation,
    NewMessagePush,
    RenameGroupChatResult,
  } from "./types";
  import { detectMediaType, formatDayLabel, formatTime } from "./types";

  interface Props {
    conversation: Conversation;
    onBack: () => void;
  }

  let { conversation, onBack }: Props = $props();

  const PRESENCE_POLL_MS = 20000;

  let messages = $state<ChatMessage[]>([]);
  let hasMore = $state(false);
  let loading = $state(true);
  let loadingOlder = $state(false);
  let sending = $state(false);
  let errorMsg = $state("");

  // 題はサーバーから受け取った名前をローカルに保持する（グループ名変更を即時反映するため）
  // svelte-ignore state_referenced_locally
  let conversationName = $state(conversation.name);
  let renameOpen = $state(false);
  let renameName = $state("");
  let renameError = $state("");
  let renaming = $state(false);

  let messageText = $state("");
  let attachment = $state<{ url: string; type: "image" | "video" } | null>(
    null,
  );

  let attachSheetOpen = $state(false);
  let menuSheetOpen = $state(false);
  let photos = $state<{ id: number; url: string }[]>([]);
  let loadingPhotos = $state(false);
  let attachUrlInput = $state("");

  let scrollEl: HTMLDivElement | undefined = $state();

  // オンライン状態（citizenid → online）。初期値は一覧取得時のスナップショット
  // （会話を切り替える際は ChatView ごと再マウントされるため初期値キャプチャで問題ない）
  // svelte-ignore state_referenced_locally
  let presence = $state<Record<string, boolean>>(
    Object.fromEntries(
      conversation.members.map((m) => [m.citizenid, m.isOnline]),
    ),
  );

  let memberByCitizenid = $derived(
    new Map(conversation.members.map((m) => [m.citizenid, m])),
  );

  let canSend = $derived(
    !sending && (messageText.trim() !== "" || attachment !== null),
  );

  // ヘッダーのオンライン表示（DM: 相手 / グループ: 自分以外のオンライン人数）
  let onlineLabel = $derived.by(() => {
    const others = conversation.members.filter((m) => !m.isSelf);
    if (!conversation.isGroup) {
      const partner = others[0];
      return partner && presence[partner.citizenid]
        ? $t("online")
        : $t("offline");
    }
    const count = others.filter((m) => presence[m.citizenid]).length;
    return count > 0
      ? `${count}${$t("peopleOnlineSuffix")}`
      : $t("offline");
  });
  let isPartnerOnline = $derived(onlineLabel !== $t("offline"));

  // 日付が変わる位置に区切りタイトルを挟むための表示用リスト
  let displayItems = $derived.by(() => {
    const items: { dayLabel: string | null; message: ChatMessage }[] = [];
    let prevDay = "";
    for (const m of messages) {
      const day = m.createdAt ? localDateKey(m.createdAt) : "";
      items.push({
        dayLabel: day !== prevDay ? formatDayLabel(m.createdAt, $t) : null,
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
      const res = await fetchNui<{ messages: ChatMessage[]; hasMore: boolean }>(
        "getChatMessages",
        { conversationId: conversation.id },
      );
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      messages = Array.isArray(res.messages) ? res.messages : [];
      hasMore = !!res.hasMore;
      // loading中はメッセージ一覧が未マウントで scrollHeight≈0 になるため、
      // スピナーを外してから最下部へスクロールする（PHONE-05）
      loading = false;
      await scrollToBottom();
    } catch (e) {
      console.error("Failed to load messages:", e);
      loading = false;
    }
  }

  async function loadOlder() {
    if (loadingOlder || !hasMore || messages.length === 0) return;
    loadingOlder = true;
    const prevHeight = scrollEl?.scrollHeight ?? 0;
    const prevTop = scrollEl?.scrollTop ?? 0;
    try {
      const res = await fetchNui<{ messages: ChatMessage[]; hasMore: boolean }>(
        "getChatMessages",
        { conversationId: conversation.id, beforeId: messages[0].id },
      );
      const olderMessages = Array.isArray(res.messages) ? res.messages : [];
      messages = [...olderMessages, ...messages];
      hasMore = !!res.hasMore;
      // 読み込み前に見ていた位置を維持する
      await tick();
      if (scrollEl)
        scrollEl.scrollTop = scrollEl.scrollHeight - prevHeight + prevTop;
    } catch (e) {
      console.error("Failed to load older messages:", e);
    } finally {
      loadingOlder = false;
    }
  }

  async function send() {
    if (!canSend) return;
    sending = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{
        success: boolean;
        result?: ChatMessage | string;
      }>("sendChatMessage", {
        conversationId: conversation.id,
        content: messageText.trim(),
        mediaUrl: attachment?.url ?? null,
        mediaType: attachment?.type ?? null,
      });
      if (res.success && typeof res.result === "object") {
        messages = [...messages, res.result];
        messageText = "";
        attachment = null;
        await scrollToBottom(true);
      } else {
        errorMsg =
          typeof res.result === "string" ? res.result : $t("sendFailed");
      }
    } catch (e) {
      console.error("Failed to send message:", e);
      errorMsg = $t("sendFailed");
    } finally {
      sending = false;
    }
  }

  // Enter で送信（Shift+Enter は改行のまま）
  function onKeydownCapture(e: KeyboardEvent) {
    if (
      e.key === "Enter" &&
      !e.shiftKey &&
      e.target instanceof HTMLTextAreaElement
    ) {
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
    attachment = { url, type: detectMediaType(url) };
    attachSheetOpen = false;
  }

  async function leaveChat() {
    try {
      const res = await fetchNui<{ success: boolean }>("leaveChat", {
        conversationId: conversation.id,
      });
      if (res.success) {
        menuSheetOpen = false;
        onBack();
      }
    } catch (e) {
      console.error("Failed to leave chat:", e);
    }
  }

  // グループ名変更の窓を開く（DMでは入口を出さない）
  function openRename() {
    if (!conversation.isGroup) return;
    renameName = conversationName;
    renameError = "";
    renameOpen = true;
  }

  function closeRename() {
    if (renaming) return;
    renameOpen = false;
  }

  async function saveRename() {
    if (renaming) return;
    const name = renameName.trim();
    if (name === "") {
      renameError = $t("groupNameRequired");
      return;
    }

    renaming = true;
    renameError = "";
    try {
      const res = await fetchNui<{
        success: boolean;
        result?: RenameGroupChatResult | string;
      }>("renameGroupChat", { conversationId: conversation.id, name });
      if (res.success && typeof res.result === "object" && res.result) {
        conversationName = res.result.name;
        if (res.result.message) {
          messages = [...messages, res.result.message];
          await tick();
          await scrollToBottom(true);
        }
        renameOpen = false;
      } else {
        renameError =
          typeof res.result === "string"
            ? res.result
            : $t("renameGroupFailed");
      }
    } catch (e) {
      console.error("Failed to rename group:", e);
      renameError = $t("renameGroupFailed");
    } finally {
      renaming = false;
    }
  }

  async function refreshPresence() {
    try {
      const res = await fetchNui<{ citizenid: string; isOnline: boolean }[]>(
        "getChatPresence",
        {
          conversationId: conversation.id,
        },
      );
      if (Array.isArray(res) && res.length > 0) {
        presence = Object.fromEntries(
          res.map((p) => [p.citizenid, p.isOnline]),
        );
      }
    } catch (e) {
      console.error("Failed to refresh presence:", e);
    }
  }

  // チャット表示中の新着受信: 自分の会話なら追記して即既読化
  useNuiEvent<NewMessagePush>("messages:new", async (push) => {
    if (push.conversationId !== conversation.id) return;
    if (push.conversationName) conversationName = push.conversationName;
    messages = [...messages, push.message];
    fetchNui("markChatRead", { conversationId: conversation.id }).catch(
      () => {},
    );
    await scrollToBottom(true);
  });

  onMount(() => {
    loadMessages();
    const timer = setInterval(refreshPresence, PRESENCE_POLL_MS);
    return () => clearInterval(timer);
  });
</script>

<!-- fixed 要素(Messagebar・Sheetの半透明背景等)の containing block を、スマホの実際の表示可能領域
     (screen div と同じ 402x874・角丸48pxの矩形)に限定するラッパー。transform を持たせることで
     子孫の position:fixed はこの要素基準で配置されるようになり、ベゼル込みの携帯グラフィック全体
     (454x918・四角形)まで配置がはみ出したり、Sheetの半透明背景がベゼル部分まで透けて見える問題を防ぐ。
     overflow-hidden は保険(通常は祖先の screen div 側で既にクリップされる)。 -->
<div class="h-full overflow-hidden no-scrollbar" style="transform: translateZ(0);">
  <div
    class="h-full flex flex-col min-h-0"
    onkeydowncapture={onKeydownCapture}
    role="presentation"
  >
    <Navbar class="ui-navbar">
      {#snippet title()}
        {#if conversation.isGroup}
          <button
            type="button"
            class="max-w-full truncate active:opacity-60"
            onclick={openRename}
            title={$t("changeGroupName")}
            aria-label={$t("changeGroupName")}
          >
            {conversationName}
          </button>
        {:else}
          {conversationName}
        {/if}
      {/snippet}
      {#snippet left()}
        <NavbarBackLink text={$t("back")} onclick={onBack} />
      {/snippet}
      {#snippet subtitle()}
        <span class="flex items-center justify-center gap-1 text-xs">
          <span
            class="w-1.5 h-1.5 rounded-full {isPartnerOnline
              ? 'bg-green-500'
              : 'bg-gray-400'}"
          ></span>
          {onlineLabel}
        </span>
      {/snippet}
      {#snippet right()}
        <button
          class="mr-2 text-brand-primary flex items-center"
          onclick={() => (menuSheetOpen = true)}
          aria-label={$t("chatMenu")}
        >
          <ion-icon
            name="ellipsis-horizontal-circle-outline"
            style="font-size: 24px;"
          ></ion-icon>
        </button>
      {/snippet}
    </Navbar>

    <!-- メッセージ一覧 -->
    <div
      bind:this={scrollEl}
      class="flex-1 overflow-y-auto no-scrollbar min-h-0 px-2 pb-36"
    >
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
              class="text-xs text-brand-primary px-3 py-1.5 rounded-full bg-brand-primary/10"
              onclick={loadOlder}
              disabled={loadingOlder}
            >
              {loadingOlder ? $t("loading") : $t("loadOlderMessages")}
            </button>
          </div>
        {/if}

        <Messages>
          {#each displayItems as item (item.message.id)}
            {#if item.dayLabel}
              <MessagesTitle><b>{item.dayLabel}</b></MessagesTitle>
            {/if}
            {#if item.message.isMine}
              <Message
                type="sent"
                textFooter={formatTime(item.message.createdAt)}
              >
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
                        alt={$t("attachedImage")}
                        class="rounded-xl my-1 max-w-full max-h-64 object-contain"
                      />
                    {/if}
                  {/if}
                  {#if item.message.content}
                    <span class="whitespace-pre-wrap"
                      >{item.message.content}</span
                    >
                  {/if}
                {/snippet}
              </Message>
            {:else}
              <Message
                type="received"
                name={conversation.isGroup
                  ? item.message.senderName
                  : undefined}
                textFooter={formatTime(item.message.createdAt)}
              >
                {#snippet avatar()}
                  {@const member = memberByCitizenid.get(
                    item.message.senderCitizenid,
                  )}
                  <div
                    class="w-8 h-8 rounded-full bg-blue-500/15 text-blue-500 flex items-center justify-center font-bold text-xs overflow-hidden"
                  >
                    {#if member?.avatar}
                      <img
                        src={member.avatar}
                        alt={item.message.senderName}
                        class="w-full h-full object-cover"
                      />
                    {:else}
                      <span>{item.message.senderName.charAt(0)}</span>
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
                        alt={$t("attachedImage")}
                        class="rounded-xl my-1 max-w-full max-h-64 object-contain"
                      />
                    {/if}
                  {/if}
                  {#if item.message.content}
                    <span class="whitespace-pre-wrap"
                      >{item.message.content}</span
                    >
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
            class="w-12 h-12 rounded-lg bg-black/80 text-white flex items-center justify-center shrink-0"
          >
            <ion-icon name="videocam" style="font-size: 20px;"></ion-icon>
          </div>
        {:else}
          <img
            src={attachment.url}
            alt={$t("attachmentPreview")}
            class="w-12 h-12 rounded-lg object-cover shrink-0"
          />
        {/if}
        <span class="flex-1 text-xs text-gray-500 dark:text-gray-400 truncate">
          {attachment.type === "video"
            ? $t("attachVideo")
            : $t("attachImage")}
        </span>
        <button
          class="w-7 h-7 rounded-full bg-black/50 text-white flex items-center justify-center shrink-0"
          onclick={() => (attachment = null)}
          aria-label={$t("removeAttachment")}
        >
          <ion-icon name="close" style="font-size: 16px;"></ion-icon>
        </button>
      </div>
    {/if}

    <!-- 入力バー。fixed の包含ブロックは上部の transform ラッパー(スマホの表示可能領域と同じ 402x874)。
       Konsta既定の start-0/w-full のまま画面左右端まで背景を伸ばし(内側の余白はToolbarのpx-safe-4に任せる)、
       下端は bottom-0 で隙間なく密着させる -->
    <Messagebar
      class="fixed bottom-0 z-20 no-scrollbar"
      placeholder={$t("messagePlaceholder")}
      bind:value={messageText}
    >
      {#snippet left()}
        <button
          class="text-brand-primary flex items-center px-1"
          onclick={openAttachSheet}
          aria-label={$t("attachMedia")}
        >
          <ion-icon name="image-outline" style="font-size: 24px;"></ion-icon>
        </button>
      {/snippet}
      {#snippet right()}
        <button
          class="flex items-center px-1 {canSend
            ? 'text-brand-primary'
            : 'text-gray-400 opacity-50'}"
          onclick={send}
          disabled={!canSend}
          aria-label={$t("send")}
        >
          <ion-icon name="arrow-up-circle" style="font-size: 28px;"></ion-icon>
        </button>
      {/snippet}
    </Messagebar>
  </div>

  <!-- 添付選択シート（写真アプリのギャラリー or URL入力）
     Sheet の fixed は上部の transform ラッパー(スマホの表示可能領域)基準のため、Konsta既定の
     left-safe/right-safe のまま画面左右端まで広がる。閉状態は top-full でラッパー下にはみ出して見えるため invisible で隠す -->
  <Sheet
    class="rounded-t-2xl {attachSheetOpen ? '' : 'invisible'}"
    opened={attachSheetOpen}
    onBackdropClick={() => (attachSheetOpen = false)}
  >
    <div class="p-4 pb-6 max-h-96 overflow-y-auto no-scrollbar">
      <p class="text-sm font-semibold text-gray-900 dark:text-white mb-3">
        {$t("attachMedia")}
      </p>

      <!-- URL添付（動画は拡張子で自動判定） -->
      <div class="flex items-center gap-2 mb-4">
        <input
          type="text"
          bind:value={attachUrlInput}
          placeholder={$t("attachUrlPlaceholder")}
          class="flex-1 px-3 py-2 rounded-lg bg-gray-100 dark:bg-neutral-800 text-sm text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
        />
        <button
          class="px-3 py-2 rounded-lg bg-brand-primary text-white text-sm font-semibold disabled:opacity-40"
          onclick={attachFromUrl}
          disabled={attachUrlInput.trim() === ""}
        >
          {$t("attach")}
        </button>
      </div>

      <p class="text-xs text-gray-400 dark:text-gray-500 mb-2">
        {$t("chooseFromPhotos")}
      </p>
      {#if loadingPhotos}
        <div class="flex items-center justify-center py-8">
          <div
            class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else if photos.length === 0}
        <Block
          strong
          inset
          class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm"
        >
          {$t("noPhotos")}
        </Block>
      {:else}
        <div class="grid grid-cols-3 gap-1">
          {#each photos as photo (photo.id)}
            <button
              class="aspect-square overflow-hidden bg-gray-200 dark:bg-neutral-800 rounded"
              onclick={() => attachPhoto(photo.url)}
            >
              <img
                src={photo.url}
                alt={$t("photo")}
                class="w-full h-full object-cover"
              />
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
      <p class="text-sm font-semibold text-gray-900 dark:text-white mb-1">
        {conversationName}
      </p>
      {#if conversation.isGroup}
        <p class="text-xs text-gray-400 mb-3">
          {$t("membersCount").replace(
            "{count}",
            String(conversation.members.length),
          )}
        </p>
        <div class="max-h-40 overflow-y-auto no-scrollbar mb-3 space-y-1">
          {#each conversation.members as member (member.citizenid)}
            <div class="flex items-center gap-2 px-1 py-1">
              <span
                class="w-2 h-2 rounded-full {presence[member.citizenid]
                  ? 'bg-green-500'
                  : 'bg-gray-400'}"
              ></span>
              <span class="text-sm text-gray-700 dark:text-gray-300 truncate">
                {member.name}{member.isSelf ? $t("selfSuffix") : ""}
              </span>
            </div>
          {/each}
        </div>
        <button
          class="w-full py-2.5 mb-2 rounded-xl bg-brand-primary/10 text-brand-primary text-sm font-semibold"
          onclick={() => {
            menuSheetOpen = false;
            openRename();
          }}
        >
          {$t("changeGroupName")}
        </button>
      {:else}
        <p class="text-xs text-gray-400 mb-3">{onlineLabel}</p>
      {/if}
      <button
        class="w-full py-2.5 rounded-xl bg-red-500/10 text-red-500 text-sm font-semibold"
        onclick={leaveChat}
      >
        {conversation.isGroup ? $t("leaveGroup") : $t("deleteConversation")}
      </button>
    </div>
  </Sheet>

  <!-- グループ名の変更（グループのみ） -->
  {#if conversation.isGroup}
    <Dialog opened={renameOpen} onBackdropClick={closeRename}>
      {#snippet title()}{$t("changeGroupName")}{/snippet}
      <div class="flex flex-col gap-2">
        <input
          type="text"
          bind:value={renameName}
          maxlength="50"
          placeholder={$t("groupName")}
          class="w-full px-3 py-2.5 rounded-xl bg-gray-100 dark:bg-neutral-800 text-[15px] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
          onkeydown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              saveRename();
            }
          }}
        />
        {#if renameError}
          <p class="text-xs text-red-500 text-center">{renameError}</p>
        {/if}
      </div>
      {#snippet buttons()}
        <DialogButton onClick={closeRename} disabled={renaming}>
          {$t("cancel")}
        </DialogButton>
        <DialogButton
          onClick={saveRename}
          disabled={renaming || renameName.trim() === ""}
        >
          {renaming ? $t("saving") : $t("save")}
        </DialogButton>
      {/snippet}
    </Dialog>
  {/if}
</div>
