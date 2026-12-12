<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { Block } from "konsta/svelte";
  import TweetCard from "./TweetCard.svelte";
  import DeleteConfirmDialog from "./DeleteConfirmDialog.svelte";
  import { toggleTweetLike, toggleTweetRetweet, deleteTweetById } from "./tweetActions";
  import type { ProfileTarget, Tweet } from "./types";

  interface Props {
    refreshKey: number;
    onOpenDetail: (id: number) => void;
    onOpenProfile: (target: ProfileTarget) => void;
    onHashtagClick: (tag: string) => void;
    onOpenImage: (url: string) => void;
    onOpenReplyCompose: (tweet: Tweet) => void;
    onOpenQuoteCompose: (tweet: Tweet) => void;
  }

  let {
    refreshKey,
    onOpenDetail,
    onOpenProfile,
    onHashtagClick,
    onOpenImage,
    onOpenReplyCompose,
    onOpenQuoteCompose,
  }: Props = $props();

  let tweets: Tweet[] = $state([]);
  let loading = $state(true);
  let loadingMore = $state(false);
  let hasMore = $state(true);
  let pendingDeleteId: number | null = $state(null);

  async function load(reset: boolean) {
    if (reset) {
      loading = true;
      hasMore = true;
    } else {
      loadingMore = true;
    }
    try {
      const beforeId = reset ? undefined : tweets[tweets.length - 1]?.id;
      const res = await fetchNui<{ tweets: Tweet[] }>("getTweets", {
        scope: "home",
        feed,
        beforeId,
      });
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるため、
      // ツイートが0件のときはArray.isArrayで確実に配列化する
      const fetched = Array.isArray(res?.tweets) ? res.tweets : [];
      tweets = reset ? fetched : [...tweets, ...fetched];
      hasMore = fetched.length > 0;
    } catch (e) {
      console.error("Failed to load home feed:", e);
    } finally {
      loading = false;
      loadingMore = false;
    }
  }

  // フォロー関係のテーブルは持たない。
  //   おすすめ   … AI住民（citizenid が 'NPC_' 始まり）の投稿
  //   フォロー中 … 実プレイヤーの投稿
  // 実質「知らない人の賑やかし」と「知り合いの投稿」の切り替えになる。
  let feed = $state<"recommend" | "following">("recommend");

  $effect(() => {
    refreshKey;
    feed;
    load(true);
  });

  async function handleToggleLike(id: number) {
    const target = tweets.find((t) => t.id === id);
    if (!target) return;
    target.isLiked = !target.isLiked;
    target.likeCount += target.isLiked ? 1 : -1;
    tweets = [...tweets];
    const result = await toggleTweetLike(id);
    if (result) {
      target.isLiked = result.liked;
      target.likeCount = result.likeCount;
      tweets = [...tweets];
    }
  }

  async function handleToggleRetweet(id: number) {
    const target = tweets.find((t) => t.id === id);
    if (!target) return;
    target.isRetweeted = !target.isRetweeted;
    target.retweetCount += target.isRetweeted ? 1 : -1;
    tweets = [...tweets];
    const result = await toggleTweetRetweet(id);
    if (result) {
      target.isRetweeted = result.retweeted;
      target.retweetCount = result.retweetCount;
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
      tweets = tweets.filter((t) => t.id !== id);
    }
  }
</script>

<!-- ホームの2タブ。X と同じく上部に固定して切り替える -->
<div
  class="flex shrink-0 border-b border-gray-200 dark:border-white/10 bg-white/90 dark:bg-black/90 backdrop-blur"
>
  {#each [{ id: "recommend", label: "おすすめ" }, { id: "following", label: "フォロー中" }] as tab (tab.id)}
    <button
      class="flex-1 py-3 text-sm font-semibold relative active:bg-gray-100 dark:active:bg-white/5
             {feed === tab.id
        ? 'text-gray-900 dark:text-white'
        : 'text-gray-500 dark:text-gray-400'}"
      onclick={() => (feed = tab.id as "recommend" | "following")}
    >
      {tab.label}
      {#if feed === tab.id}
        <span
          class="absolute bottom-0 left-1/2 -translate-x-1/2 h-1 w-12 rounded-full bg-sky-500"
        ></span>
      {/if}
    </button>
  {/each}
</div>

<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
  {#if loading}
    <div class="flex items-center justify-center py-16">
      <div
        class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if tweets.length === 0}
    <Block
      strong
      inset
      class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4"
    >
      <ion-icon name="chatbubbles-outline" style="font-size: 44px;"></ion-icon>
      <p class="mt-2">
        {feed === "following" ? "まだ住民の投稿がありません" : "まだツイートがありません"}
      </p>
    </Block>
  {:else}
    {#each tweets as tweet (tweet.id)}
      <!-- 親＋先頭返信1件を1つのまとまりとして描く。
           Xと同じく、返信が1件あればその場で見せ、2件目以降は「返信を表示」に畳む。
           以前は返信の存在が分からず、必ず個別スレッドを開くしかなかった。 -->
      <div>
        <TweetCard
          {tweet}
          hideDivider={!!tweet.firstReply}
          threadLine={!!tweet.firstReply}
          {onOpenDetail}
          {onOpenProfile}
          onToggleLike={handleToggleLike}
          onToggleRetweet={handleToggleRetweet}
          onDelete={requestDelete}
          {onHashtagClick}
          {onOpenImage}
          onReply={onOpenReplyCompose}
          onQuote={onOpenQuoteCompose}
        />

        {#if tweet.firstReply}
          <TweetCard
            tweet={tweet.firstReply}
            hideDivider={(tweet.moreReplyCount ?? 0) > 0}
            {onOpenDetail}
            {onOpenProfile}
            onToggleLike={handleToggleLike}
            onToggleRetweet={handleToggleRetweet}
            onDelete={requestDelete}
            {onHashtagClick}
            {onOpenImage}
            onReply={onOpenReplyCompose}
            onQuote={onOpenQuoteCompose}
          />

          {#if (tweet.moreReplyCount ?? 0) > 0}
            <button
              class="w-full pl-16 pr-4 pb-3 text-left text-sm text-sky-500 active:opacity-60
                     border-b border-gray-100 dark:border-white/10"
              onclick={() => onOpenDetail(tweet.firstReply!.id)}
            >
              返信を表示
            </button>
          {/if}
        {/if}
      </div>
    {/each}

    {#if hasMore}
      <div class="py-4 text-center">
        <button
          class="text-sky-500 text-sm font-medium disabled:opacity-50"
          onclick={() => load(false)}
          disabled={loadingMore}
        >
          {loadingMore ? "読み込み中..." : "もっと読み込む"}
        </button>
      </div>
    {/if}
  {/if}
</div>

<DeleteConfirmDialog
  opened={pendingDeleteId !== null}
  onConfirm={confirmDelete}
  onCancel={cancelDelete}
/>
