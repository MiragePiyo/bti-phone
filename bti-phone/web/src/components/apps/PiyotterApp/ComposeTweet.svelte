<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { contactsState } from "../../../store/contacts";
  import { phoneState } from "../../../store/phone";
  import { cameraActive, cameraAttachMode } from "../../../store/camera";
  import { Sheet, Block } from "konsta/svelte";
  import type { PiyotterProfile, Tweet } from "./types";
  import { detectDmMediaType } from "./types";

  interface Props {
    /** 自分のぴよったープロフィール。
     *  以前は phoneState（連絡先アプリの identity）のアイコンを出しており、
     *  投稿画面だけ別アプリのアイコンが表示されていた。 */
    myProfile: PiyotterProfile | null;
    replyTarget: Tweet | null;
    // 引用リツイート元。replyTargetとは排他（同時に指定されることはない）
    quoteTarget: Tweet | null;
    // ハッシュタグ検索から投稿を開始した場合など、本文にあらかじめ入れておきたい文字列
    initialContent?: string;
    onDone: () => void;
    onCancel: () => void;
  }

  let {
    myProfile,
    replyTarget,
    quoteTarget,
    initialContent = "",
    onDone,
    onCancel,
  }: Props = $props();

  let quoteAvatarError = $state(false);

  const MAX_LENGTH = 280;

  // ComposeTweetはPiyotterApp側で{#if composeOpen}により開くたびに再マウントされるコンポーネントの
  // ため、初期値としてのみpropを読めば十分（以後のprefill変更を反映する必要はない）
  // svelte-ignore state_referenced_locally
  let content = $state(initialContent);
  let imageUrl: string | null = $state(null);
  let mentions: { name: string; number: string }[] = $state([]);
  let posting = $state(false);
  let errorMsg = $state("");

  // 添付メディアの種別。imageUrlが動画かどうかは拡張子から判定する(detectDmMediaType流用)
  let mediaType = $derived<"image" | "video" | null>(imageUrl ? detectDmMediaType(imageUrl) : null);

  let photoSheetOpen = $state(false);
  let videoSheetOpen = $state(false);
  let mentionSheetOpen = $state(false);
  let photos: { id: number; url: string }[] = $state([]);
  let videos: { id: number; url: string; duration: number | null }[] = $state([]);
  let loadingPhotos = $state(false);
  let loadingVideos = $state(false);
  let ownAvatarError = $state(false);

  // テキストエリアは初期状態で1行分の高さのみ確保し、改行やテキスト量に応じて
  // 自動で伸びる（下の引用カード・画像が押し下げられる）ようにする
  let textareaEl: HTMLTextAreaElement | undefined = $state();

  function autoResizeTextarea() {
    if (!textareaEl) return;
    textareaEl.style.height = "auto";
    textareaEl.style.height = `${textareaEl.scrollHeight}px`;
  }

  $effect(() => {
    content;
    autoResizeTextarea();
  });

  // サーバーの utf8.len と揃えるためコードポイント単位で数える(サロゲートペア対策)
  let remaining = $derived(MAX_LENGTH - Array.from(content).length);
  // 引用リツイートは引用元自体が内容になるため、本文・画像が空でも投稿できる
  let canSubmit = $derived(
    !posting && (content.trim() !== "" || !!imageUrl || !!quoteTarget) && remaining >= 0,
  );

  async function openPhotoSheet() {
    photoSheetOpen = true;
    loadingPhotos = true;
    try {
      const res = await fetchNui<{ id: number; url: string }[]>("getPhotos");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      photos = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load photos:", e);
    } finally {
      loadingPhotos = false;
    }
  }

  function selectPhoto(url: string) {
    imageUrl = url;
    photoSheetOpen = false;
  }

  async function openVideoSheet() {
    videoSheetOpen = true;
    loadingVideos = true;
    try {
      const res = await fetchNui<{ id: number; url: string; duration: number | null }[]>(
        "getVideos",
      );
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      videos = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load videos:", e);
    } finally {
      loadingVideos = false;
    }
  }

  function selectVideo(url: string) {
    imageUrl = url;
    videoSheetOpen = false;
  }

  // ぴよったーから直接カメラを起動して撮影→そのまま添付する。
  // 撮影中はスマホUI全体が非表示になり(cameraSetActive)、アップロード完了後に
  // cameraDone イベントで撮影結果のURLを受け取る（この画面はマウントされたまま）
  let waitingCamera = $state(false);

  function launchCamera() {
    photoSheetOpen = false;
    waitingCamera = true;
    // CameraOverlayが撮影完了後に写真アプリへ自動遷移しないようにする
    // （このComposeTweet画面に戻って撮影結果を直接添付したいため）
    cameraAttachMode.set(true);
    cameraActive.set(true);
  }

  useNuiEvent<{ success: boolean; photo?: { url: string } }>("cameraDone", (data) => {
    if (!waitingCamera) return;
    waitingCamera = false;
    if (data.success && data.photo?.url) {
      imageUrl = data.photo.url;
    }
  });

  function insertMention(contact: { name: string; number: string }) {
    if (!mentions.some((m) => m.number === contact.number)) {
      mentions = [...mentions, { name: contact.name, number: contact.number }];
    }
    const needsSpace = content.length > 0 && !content.endsWith(" ") && !content.endsWith("\n");
    content = `${content}${needsSpace ? " " : ""}@${contact.name} `;
    mentionSheetOpen = false;
  }

  async function submit() {
    if (!canSubmit) return;
    posting = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("postTweet", {
        content: content.trim(),
        imageUrl,
        replyToId: replyTarget?.id ?? null,
        quoteTweetId: quoteTarget?.id ?? null,
        mentions,
      });
      if (res.success) {
        onDone();
      } else {
        errorMsg = res.message || "投稿に失敗しました";
      }
    } catch (e) {
      console.error("Failed to post tweet:", e);
      errorMsg = "投稿に失敗しました";
    } finally {
      posting = false;
    }
  }
</script>

<!-- fixed 要素(Sheetの半透明背景等)の containing block を、スマホの実際の表示可能領域
     (screen div と同じ 402x874・角丸48pxの矩形)に限定するラッパー。transform を持たせることで
     子孫の position:fixed はこの要素基準で配置されるようになり、ベゼル込みの携帯グラフィック全体
     (454x918・四角形)まで配置がはみ出す問題を防ぐ。overflow-hidden は保険。 -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<div class="h-full flex flex-col min-h-0 bg-white dark:bg-black">
  <!-- Konsta の Navbar に left/right スニペットを渡すと iOS の半透明"Glass"ボタン(backdrop-blur付き)で
       囲われてしまい、フラットな投稿画面には合わないため、ここでは素のdivでトップバーを組む。 -->
  <div
    class="pt-12 pb-2 px-3 flex items-center justify-between sticky top-0 z-10 bg-white dark:bg-black border-b border-gray-100 dark:border-white/10"
  >
    <button
      class="flex items-center justify-center text-gray-900 dark:text-white focus:outline-none {replyTarget
        ? 'w-9 h-9'
        : 'h-9 px-1'}"
      onclick={onCancel}
      aria-label={replyTarget ? "閉じる" : "キャンセル"}
    >
      {#if replyTarget}
        <ion-icon name="close" style="font-size: 22px;"></ion-icon>
      {:else}
        <span class="text-[15px] whitespace-nowrap">キャンセル</span>
      {/if}
    </button>
    {#if !replyTarget}
      <button
        class="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-sky-500 disabled:opacity-40 focus:outline-none"
        onclick={submit}
        disabled={!canSubmit}
      >
        {posting ? "投稿中..." : "投稿"}
      </button>
    {/if}
  </div>

  <div class="flex-1 overflow-y-auto no-scrollbar min-h-0">
    {#if replyTarget}
      <!-- 返信先ツイートの引用表示 -->
      <div class="px-4 pt-3 pb-2 border-b border-gray-100 dark:border-white/10">
        <div class="flex gap-3">
          <div
            class="w-10 h-10 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-sm overflow-hidden shrink-0"
          >
            {#if replyTarget.authorAvatar}
              <img
                src={replyTarget.authorAvatar}
                alt={replyTarget.authorName}
                class="w-full h-full object-cover"
              />
            {:else}
              <span>{replyTarget.authorName.charAt(0)}</span>
            {/if}
          </div>
          <div class="flex-1 min-w-0">
            <span class="font-semibold text-[15px] text-gray-900 dark:text-white">
              {replyTarget.authorName}
            </span>
            {#if replyTarget.content}
              <p
                class="text-[15px] text-gray-900 dark:text-white whitespace-pre-wrap wrap-break-word leading-snug mt-0.5"
              >
                {replyTarget.content}
              </p>
            {/if}
          </div>
        </div>
        <p class="text-xs text-gray-400 mt-2 ml-13">
          返信先: <span class="text-sky-500">@{replyTarget.authorName}</span>さん
        </p>
      </div>
    {/if}

    <div class="flex gap-3 px-4 py-3">
      <div
        class="w-10 h-10 rounded-full bg-sky-500 text-white flex items-center justify-center font-bold text-sm overflow-hidden shrink-0"
      >
        {#if myProfile?.avatarUrl && !ownAvatarError}
          <img
            src={myProfile.avatarUrl}
            alt={myProfile.username}
            class="w-full h-full object-cover"
            onerror={() => (ownAvatarError = true)}
          />
        {:else}
          <span>👤</span>
        {/if}
      </div>
      <div class="flex-1 min-w-0">
        <textarea
          bind:this={textareaEl}
          bind:value={content}
          oninput={autoResizeTextarea}
          rows="1"
          placeholder={replyTarget ? "返信をポスト" : quoteTarget ? "コメントを追加" : "いまどうしてる？"}
          class="w-full resize-none bg-transparent text-gray-900 dark:text-white text-base placeholder-gray-400 focus:outline-none no-scrollbar overflow-hidden"
        ></textarea>

        <!-- 引用リツイート元の埋め込みカード（本文入力の下に表示する） -->
        {#if quoteTarget}
          <div class="mt-2 rounded-2xl border border-gray-200 dark:border-white/15 overflow-hidden">
            <div class="px-3 pt-2.5 flex items-center gap-1.5">
              <div
                class="w-5 h-5 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-2xs overflow-hidden shrink-0"
              >
                {#if quoteTarget.authorAvatar && !quoteAvatarError}
                  <img
                    src={quoteTarget.authorAvatar}
                    alt={quoteTarget.authorName}
                    class="w-full h-full object-cover"
                    onerror={() => (quoteAvatarError = true)}
                  />
                {:else}
                  <span>{quoteTarget.authorName.charAt(0)}</span>
                {/if}
              </div>
              <span class="font-semibold text-[13px] text-gray-900 dark:text-white truncate">
                {quoteTarget.authorName}
              </span>
              {#if quoteTarget.authorId}
                <span class="text-[11px] text-gray-400 truncate">@{quoteTarget.authorId}</span>
              {/if}
            </div>
            {#if quoteTarget.content}
              <p
                class="px-3 pt-1 text-[13px] text-gray-900 dark:text-white whitespace-pre-wrap wrap-break-word leading-snug"
              >
                {quoteTarget.content}
              </p>
            {/if}
            {#if quoteTarget.imageUrl && quoteTarget.mediaType === "video"}
              <!-- svelte-ignore a11y_media_has_caption -->
              <video
                src={quoteTarget.imageUrl}
                controls
                class="w-full max-h-56 object-cover mt-2"
              ></video>
            {:else if quoteTarget.imageUrl}
              <img
                src={quoteTarget.imageUrl}
                alt="引用元の添付画像"
                class="w-full max-h-56 object-cover mt-2"
              />
            {:else}
              <div class="h-2.5"></div>
            {/if}
          </div>
        {/if}

        {#if imageUrl}
          <div
            class="relative mt-2 rounded-2xl overflow-hidden border border-gray-100 dark:border-white/10"
          >
            {#if mediaType === "video"}
              <!-- svelte-ignore a11y_media_has_caption -->
              <video src={imageUrl} controls class="w-full max-h-56 object-cover"></video>
            {:else}
              <img src={imageUrl} alt="添付画像" class="w-full max-h-56 object-cover" />
            {/if}
            <button
              class="absolute top-2 right-2 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center focus:outline-none"
              onclick={() => (imageUrl = null)}
              aria-label={mediaType === "video" ? "動画を削除" : "画像を削除"}
            >
              <ion-icon name="close" style="font-size: 16px;"></ion-icon>
            </button>
          </div>
        {/if}

        {#if errorMsg}
          <p class="text-xs text-red-500 mt-2">{errorMsg}</p>
        {/if}
      </div>
    </div>
  </div>

  <div
    class="flex items-center justify-between px-4 py-4 border-t border-gray-100 dark:border-white/10"
  >
    <div class="flex items-center gap-4 text-sky-500 ml-4">
      <button onclick={openPhotoSheet} aria-label="画像を追加">
        <ion-icon name="image-outline" style="font-size: 22px;"></ion-icon>
      </button>
      <button onclick={openVideoSheet} aria-label="動画を追加">
        <ion-icon name="videocam-outline" style="font-size: 22px;"></ion-icon>
      </button>
      <button onclick={launchCamera} aria-label="カメラで撮影">
        <ion-icon name="camera-outline" style="font-size: 22px;"></ion-icon>
      </button>
      <button onclick={() => (mentionSheetOpen = true)} aria-label="メンション">
        <ion-icon name="at-outline" style="font-size: 22px;"></ion-icon>
      </button>
    </div>
    <div class="flex items-center gap-3 mr-4">
      <span class="text-xs {remaining < 0 ? 'text-red-500' : 'text-gray-400'}">{remaining}</span>
      {#if replyTarget}
        <button
          class="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-sky-500 disabled:opacity-40 focus:outline-none"
          onclick={submit}
          disabled={!canSubmit}
        >
          {posting ? "送信中..." : "返信"}
        </button>
      {/if}
    </div>
  </div>
</div>

<!-- 画像選択シート（写真アプリのギャラリーから選ぶ） -->
<Sheet
  class="rounded-t-2xl {photoSheetOpen ? '' : 'invisible'}"
  opened={photoSheetOpen}
  onBackdropClick={() => (photoSheetOpen = false)}
>
  <div class="p-4 pb-6 max-h-96 overflow-y-auto no-scrollbar">
    <p class="text-sm font-semibold text-gray-900 dark:text-white mb-3">写真から選択</p>
    <button
      class="w-full mb-3 py-2.5 rounded-xl border border-sky-500/40 text-sky-500 text-sm font-semibold flex items-center justify-center gap-2 active:bg-sky-500/10"
      onclick={launchCamera}
    >
      <ion-icon name="camera-outline" style="font-size: 18px;"></ion-icon>
      カメラで撮影する
    </button>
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
            onclick={() => selectPhoto(photo.url)}
          >
            <img src={photo.url} alt="写真" class="w-full h-full object-cover" />
          </button>
        {/each}
      </div>
    {/if}
  </div>
</Sheet>

<!-- 動画選択シート（カメラアプリで撮影済みの動画から選ぶ） -->
<Sheet
  class="rounded-t-2xl {videoSheetOpen ? '' : 'invisible'}"
  opened={videoSheetOpen}
  onBackdropClick={() => (videoSheetOpen = false)}
>
  <div class="p-4 pb-6 max-h-96 overflow-y-auto no-scrollbar">
    <p class="text-sm font-semibold text-gray-900 dark:text-white mb-3">動画から選択</p>
    {#if loadingVideos}
      <div class="flex items-center justify-center py-8">
        <div
          class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if videos.length === 0}
      <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
        動画がありません。先にカメラアプリで撮影してください。
      </Block>
    {:else}
      <div class="grid grid-cols-3 gap-1">
        {#each videos as video (video.id)}
          <button
            class="relative aspect-square overflow-hidden bg-gray-200 dark:bg-neutral-800 rounded"
            onclick={() => selectVideo(video.url)}
          >
            <!-- svelte-ignore a11y_media_has_caption -->
            <video src={video.url} muted class="w-full h-full object-cover pointer-events-none"
            ></video>
            <span
              class="absolute inset-0 flex items-center justify-center bg-black/20 text-white pointer-events-none"
            >
              <ion-icon name="play-circle" style="font-size: 24px;"></ion-icon>
            </span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
</Sheet>

<!-- メンション選択シート（連絡先から選ぶ） -->
<Sheet
  class="rounded-t-2xl {mentionSheetOpen ? '' : 'invisible'}"
  opened={mentionSheetOpen}
  onBackdropClick={() => (mentionSheetOpen = false)}
>
  <div class="p-4 pb-6 max-h-96 overflow-y-auto no-scrollbar">
    <p class="text-sm font-semibold text-gray-900 dark:text-white mb-3">メンションする相手を選択</p>
    {#if $contactsState.length === 0}
      <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
        連絡先がありません
      </Block>
    {:else}
      <div class="space-y-1">
        {#each $contactsState as contact}
          <button
            class="w-full flex items-center gap-3 px-2 py-2 rounded-lg active:bg-gray-100 dark:active:bg-white/5"
            onclick={() => insertMention({ name: contact.name, number: contact.number })}
          >
            <div
              class="w-9 h-9 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-sm overflow-hidden shrink-0"
            >
              {#if contact.avatar}
                <img src={contact.avatar} alt={contact.name} class="w-full h-full object-cover" />
              {:else}
                <span>{contact.name.charAt(0)}</span>
              {/if}
            </div>
            <span class="text-sm text-gray-900 dark:text-white">{contact.name}</span>
          </button>
        {/each}
      </div>
    {/if}
  </div>
</Sheet>
</div>
