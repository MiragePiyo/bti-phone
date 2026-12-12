<script lang="ts">
  import { phoneState } from "../../../store/phone";
  import { fetchNui } from "../../../utils/fetchNui";
  import { Block } from "konsta/svelte";
  import TweetCard from "./TweetCard.svelte";
  import DeleteConfirmDialog from "./DeleteConfirmDialog.svelte";
  import { toggleTweetLike, toggleTweetRetweet, deleteTweetById } from "./tweetActions";
  import type { PiyotterProfile, ProfileTarget, Tweet } from "./types";

  interface Props {
    target: ProfileTarget | null;
    refreshKey: number;
    onOpenDetail: (id: number) => void;
    onOpenProfile: (target: ProfileTarget) => void;
    onHashtagClick: (tag: string) => void;
    onOpenImage: (url: string) => void;
    onOpenReplyCompose: (tweet: Tweet) => void;
    onOpenQuoteCompose: (tweet: Tweet) => void;
    onEditProfile: () => void;
    // 他人のプロフィールのDMボタン。成功したらtrue（呼び出し側がDM画面へ遷移する）
    onOpenDm: (citizenid: string) => Promise<boolean>;
    /** アプリ起動時に取得済みの自分のぴよったープロフィール。
     *  読み込み中のフォールバックに使う。これが無いと phoneState（連絡先アプリの
     *  名前とアイコン）が一瞬見えてから上書きされる。 */
    myProfile: PiyotterProfile | null;
    /** 読み込んだプロフィールを親へ渡す（Navbarのタイトル・投稿数表示用） */
    onProfileLoaded?: (profile: PiyotterProfile | null) => void;
  }

  let {
    target,
    refreshKey,
    onOpenDetail,
    onOpenProfile,
    onHashtagClick,
    onOpenImage,
    onOpenReplyCompose,
    onOpenQuoteCompose,
    onEditProfile,
    onOpenDm,
    myProfile,
    onProfileLoaded,
  }: Props = $props();

  let profile = $state<PiyotterProfile | null>(null);
  let dmStarting = $state(false);
  let dmError = $state("");

  async function handleOpenDm() {
    if (!target || dmStarting) return;
    dmStarting = true;
    dmError = "";
    const ok = await onOpenDm(target.citizenid);
    if (!ok) {
      dmError = "DMを開始できませんでした";
      dmStarting = false;
    }
    // 成功時はPiyotterApp側で画面遷移するため、このコンポーネントは非表示になり
    // dmStarting=falseへ戻す必要はない
  }

  // ぴよったー専用プロフィール(profile)が取得できるまでの一瞬は、既存のフォールバック
  // (tweetスナップショットのtarget、またはアプリ起動時に取得済みの myProfile)でちらつきを避ける。
  //
  // 以前は phoneState（連絡先アプリ側の名前・アイコン）をフォールバックにしていたため、
  // アカウントタブを開いた瞬間に**別アプリの identity が一瞬表示されてから**
  // ぴよったーのものに差し替わっていた。自分のプロフィールは既にアプリ起動時に
  // 取得済みなので、そちらを使えばちらつかない。
  // 値は未設定時に空文字列("")になるため、null合体(??)ではなく
  // ||で空文字列もフォールバック対象にする（ContactsApp.svelte の myCardContact と同じ扱い）
  let displayName = $derived(
    profile?.username || target?.name || (!target ? myProfile?.username : "") || "自分",
  );
  let displayAvatar = $derived(
    profile?.avatarUrl || target?.avatar || (!target ? myProfile?.avatarUrl : "") || "",
  );
  let displayNumber = $derived(target ? null : $phoneState.ownNumber);
  let displayBanner = $derived(profile?.bannerUrl || "");
  // 公式マーク。表示中のプロフィールに合わせる（自分のプロフィール画面は myProfile を使う）
  let displayOfficial = $derived(
    profile?.isOfficial === true || (!target && myProfile?.isOfficial === true),
  );

  // 本家Xの3タブ。フォロー数は持たないので出さない
  type ProfileTab = "posts" | "replies" | "media";
  let tab = $state<ProfileTab>("posts");
  const TABS: { id: ProfileTab; label: string }[] = [
    { id: "posts", label: "ポスト" },
    { id: "replies", label: "返信" },
    { id: "media", label: "メディア" },
  ];

  // '2026-05-13' → '2026年5月から利用しています'
  let joinedLabel = $derived.by(() => {
    const raw = profile?.joinedAt;
    if (!raw) return "";
    const m = raw.match(/^(\d{4})-(\d{2})/);
    if (!m) return "";
    return `${m[1]}年${Number(m[2])}月から利用しています`;
  });

  let tweets: Tweet[] = $state([]);
  let loading = $state(true);
  let avatarError = $state(false);
  let bannerError = $state(false);
  let pendingDeleteId: number | null = $state(null);

  async function loadProfile() {
    try {
      profile = await fetchNui<PiyotterProfile | null>("getPiyotterProfile", {
        citizenid: target?.citizenid,
      });
      onProfileLoaded?.(profile);
    } catch (e) {
      console.error("Failed to load piyotter profile:", e);
    }
  }

  async function load() {
    loading = true;
    avatarError = false;
    try {
      const res = await fetchNui<{ tweets: Tweet[] }>("getTweets", {
        scope: "profile",
        citizenid: target?.citizenid,
        tab,
      });
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      tweets = Array.isArray(res?.tweets) ? res.tweets : [];
    } catch (e) {
      console.error("Failed to load profile tweets:", e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    target;
    refreshKey;
    bannerError = false;
    loadProfile();
  });

  // タブ切り替えでは一覧だけ引き直す（プロフィール自体は変わらない）
  $effect(() => {
    target;
    refreshKey;
    tab;
    load();
  });

  async function handleToggleLike(id: number) {
    const t = tweets.find((tw) => tw.id === id);
    if (!t) return;
    t.isLiked = !t.isLiked;
    t.likeCount += t.isLiked ? 1 : -1;
    tweets = [...tweets];
    const result = await toggleTweetLike(id);
    if (result) {
      t.isLiked = result.liked;
      t.likeCount = result.likeCount;
      tweets = [...tweets];
    }
  }

  async function handleToggleRetweet(id: number) {
    const t = tweets.find((tw) => tw.id === id);
    if (!t) return;
    t.isRetweeted = !t.isRetweeted;
    t.retweetCount += t.isRetweeted ? 1 : -1;
    tweets = [...tweets];
    const result = await toggleTweetRetweet(id);
    if (result) {
      t.isRetweeted = result.retweeted;
      t.retweetCount = result.retweetCount;
      tweets = [...tweets];
    }
  }

  function requestDelete(id: number) {
    pendingDeleteId = id;
  }

  function cancelDelete() {
    pendingDeleteId = null;
  }

  async function confirmDelete() {
    const id = pendingDeleteId;
    pendingDeleteId = null;
    if (id === null) return;
    if (await deleteTweetById(id)) {
      tweets = tweets.filter((tw) => tw.id !== id);
    }
  }
</script>

<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
  <!-- 本家Xと同じ構成: ヘッダー画像 → 重ねたアバター → 操作ボタン → 名前・bio・メタ → タブ。
       フォロー関係は持たないので、フォロー数/フォロワー数は出さない -->
  <div class="relative">
    <div class="h-32 w-full bg-gray-200 dark:bg-white/10 overflow-hidden">
      {#if displayBanner && !bannerError}
        <img
          src={displayBanner}
          alt=""
          class="w-full h-full object-cover"
          onerror={() => (bannerError = true)}
        />
      {/if}
    </div>

    <!-- アバターはヘッダーに半分重ねる。X と同じく白(黒)の輪郭を付ける -->
    <div class="absolute left-4 -bottom-10">
      <div
        class="w-20 h-20 rounded-full border-4 border-white dark:border-black bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-2xl overflow-hidden"
      >
        {#if displayAvatar && !avatarError}
          <img
            src={displayAvatar}
            alt={displayName}
            class="w-full h-full object-cover"
            onerror={() => (avatarError = true)}
          />
        {:else}
          <span>{displayName.charAt(0)}</span>
        {/if}
      </div>
    </div>
  </div>

  <!-- 操作ボタンはアバターと同じ高さの右端。アバターに被らないよう右寄せにする -->
  <div class="flex justify-end items-start px-4 pt-2.5 min-h-11">
    {#if profile?.isMine}
      <button
        class="px-4 py-1.5 rounded-full text-sm font-bold border border-gray-300 dark:border-white/20 text-gray-900 dark:text-white focus:outline-none active:opacity-60"
        onclick={onEditProfile}
      >
        プロフィールを編集
      </button>
    {:else if profile && target}
      <button
        class="px-4 py-1.5 rounded-full text-sm font-bold bg-sky-500 text-white flex items-center gap-1.5 disabled:opacity-50 focus:outline-none active:opacity-60"
        onclick={handleOpenDm}
        disabled={dmStarting}
      >
        <ion-icon name="paper-plane-outline" style="font-size: 15px;"></ion-icon>
        {dmStarting ? "開始中..." : "DMを送る"}
      </button>
    {/if}
  </div>

  <div class="px-4 pt-3">
    <p class="flex items-center gap-1.5 text-xl font-extrabold text-gray-900 dark:text-white leading-tight">
      <span>{displayName}</span>
      {#if displayOfficial}
        <ion-icon
          name="checkmark-circle"
          class="text-sky-500 text-[20px] shrink-0"
          role="img"
          aria-label="公式"
          title="公式"
        ></ion-icon>
      {/if}
    </p>
    {#if profile?.id}
      <p class="text-sm text-gray-500 dark:text-gray-400">@{profile.id}</p>
    {/if}

    {#if profile?.bio}
      <p class="mt-3 text-[15px] text-gray-900 dark:text-white whitespace-pre-wrap">
        {profile.bio}
      </p>
    {/if}

    <!-- メタ情報。電話番号は本家には無いが、この街では身元そのものなので残す -->
    <div class="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-gray-500 dark:text-gray-400">
      {#if displayNumber}
        <span class="flex items-center gap-1">
          <ion-icon name="call-outline" style="font-size: 15px;"></ion-icon>
          <span class="font-mono">{displayNumber}</span>
        </span>
      {/if}
      {#if joinedLabel}
        <span class="flex items-center gap-1">
          <ion-icon name="calendar-outline" style="font-size: 15px;"></ion-icon>
          {joinedLabel}
        </span>
      {/if}
    </div>

    {#if profile}
      <p class="mt-2 text-sm text-gray-500 dark:text-gray-400">
        <span class="font-bold text-gray-900 dark:text-white">{profile.postCount}</span>
        件のポスト
      </p>
    {/if}

    {#if dmError}
      <p class="mt-2 text-xs text-red-500">{dmError}</p>
    {/if}
  </div>

  <!-- タブ。ホームの2タブと同じ見た目に揃える -->
  <div class="mt-3 flex border-b border-gray-200 dark:border-white/10">
    {#each TABS as t (t.id)}
      <button
        class="flex-1 py-3 text-sm font-semibold relative active:bg-gray-100 dark:active:bg-white/5
               {tab === t.id
          ? 'text-gray-900 dark:text-white'
          : 'text-gray-500 dark:text-gray-400'}"
        onclick={() => (tab = t.id)}
      >
        {t.label}
        {#if tab === t.id}
          <span
            class="absolute bottom-0 left-1/2 -translate-x-1/2 h-1 w-12 rounded-full bg-sky-500"
          ></span>
        {/if}
      </button>
    {/each}
  </div>

  {#if loading}
    <div class="flex items-center justify-center py-16">
      <div
        class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if tweets.length === 0}
    <Block strong inset class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4">
      {tab === "replies"
        ? "まだ返信がありません"
        : tab === "media"
          ? "まだ画像・動画の投稿がありません"
          : "まだツイートがありません"}
    </Block>
  {:else}
    {#each tweets as tweet (tweet.id)}
      <TweetCard
        {tweet}
        {onOpenDetail}
        {onOpenProfile}
        onToggleLike={handleToggleLike}
        onToggleRetweet={handleToggleRetweet}
        onDelete={requestDelete}
        {onHashtagClick}
        {onOpenImage}
        onReply={onOpenReplyCompose}
        onQuote={onOpenQuoteCompose}
        retweetedByName={tweet.isRetweet ? displayName : undefined}
      />
    {/each}
  {/if}
</div>

<DeleteConfirmDialog
  opened={pendingDeleteId !== null}
  onConfirm={confirmDelete}
  onCancel={cancelDelete}
/>
