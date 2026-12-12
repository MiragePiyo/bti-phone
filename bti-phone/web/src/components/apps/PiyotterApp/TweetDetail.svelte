<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { Navbar, NavbarBackLink, Block } from "konsta/svelte";
  import TweetCard from "./TweetCard.svelte";
  import DeleteConfirmDialog from "./DeleteConfirmDialog.svelte";
  import { toggleTweetLike, toggleTweetRetweet, deleteTweetById } from "./tweetActions";
  import type { ProfileTarget, Tweet } from "./types";

  interface Props {
    tweetId: number;
    refreshKey: number;
    onBack: () => void;
    onOpenDetail: (id: number) => void;
    onOpenProfile: (target: ProfileTarget) => void;
    onOpenReplyCompose: (tweet: Tweet) => void;
    onOpenQuoteCompose: (tweet: Tweet) => void;
    onHashtagClick: (tag: string) => void;
    onOpenImage: (url: string) => void;
  }

  let {
    tweetId,
    refreshKey,
    onBack,
    onOpenDetail,
    onOpenProfile,
    onOpenReplyCompose,
    onOpenQuoteCompose,
    onHashtagClick,
    onOpenImage,
  }: Props = $props();

  let tweet: Tweet | null = $state(null);
  let replies: Tweet[] = $state([]);
  // 祖先チェーン（古い順）。返信をタップしたとき、対象を画面の中心に置きつつ
  // 上へスクロールすれば元の親ツイートまで辿れるようにする
  let ancestors: Tweet[] = $state([]);
  let focusEl: HTMLDivElement | null = $state(null);
  let scrollEl: HTMLDivElement | null = $state(null);

  // 祖先がある場合、初期表示では対象ツイートが先頭に来るようスクロールを合わせる。
  // 何もしないと一番上（最古の親）が表示され、押した投稿が画面外になる。
  $effect(() => {
    if (!focusEl || !scrollEl || ancestors.length === 0) return;
    // レイアウト確定後に位置を合わせる
    requestAnimationFrame(() => {
      if (focusEl && scrollEl) scrollEl.scrollTop = focusEl.offsetTop - scrollEl.offsetTop;
    });
  });
  // 引用一覧。今まで引用を見る手段が無かった。
  // 件数が多くなりうるので、返信の下にぶら下げず画面ごと切り替える
  let showQuotes = $state(false);
  let quotes: Tweet[] = $state([]);
  let quotesLoaded = $state(false);

  async function loadQuotes() {
    if (quotesLoaded) return;
    try {
      const res = await fetchNui<{ tweets: Tweet[] }>("getTweets", {
        scope: "quotes",
        quoteOf: tweetId,
      });
      quotes = Array.isArray(res?.tweets) ? res.tweets : [];
    } catch (e) {
      console.error("Failed to load quotes:", e);
    } finally {
      quotesLoaded = true;
    }
  }

  $effect(() => {
    if (showQuotes) loadQuotes();
  });

  /**
   * 引用一覧から引用ツイート自体を開く。
   * 引用一覧を出したまま tweetId だけ差し替えても、この画面が引用一覧のままなので
   * 何も起きていないように見える。開く前に必ず一覧を畳んで読み込みもやり直させる。
   */
  function openFromQuotes(id: number) {
    showQuotes = false;
    quotes = [];
    quotesLoaded = false;
    onOpenDetail(id);
  }
  let loading = $state(true);
  let pendingDeleteId: number | null = $state(null);

  async function load() {
    loading = true;
    try {
      const res = await fetchNui<{
        tweet: Tweet | null;
        replies: Tweet[];
        ancestors: Tweet[];
      }>("getTweetDetail", {
        tweetId,
      });
      tweet = res?.tweet ?? null;
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      replies = Array.isArray(res?.replies) ? res.replies : [];
      ancestors = Array.isArray(res?.ancestors) ? res.ancestors : [];
    } catch (e) {
      console.error("Failed to load tweet detail:", e);
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    tweetId;
    refreshKey;
    // 引用一覧は必ず畳んでから読み直す。
    // 引用画面を開いたまま投稿すると、裏の詳細だけが更新されて
    // 引用画面が取り残され、操作を受け付けない状態に見えていた
    showQuotes = false;
    quotes = [];
    quotesLoaded = false;
    load();
  });

  function findAndUpdate(id: number, updater: (t: Tweet) => void) {
    if (tweet && tweet.id === id) {
      updater(tweet);
      tweet = { ...tweet };
      return;
    }
    const r = replies.find((t) => t.id === id);
    if (r) {
      updater(r);
      replies = [...replies];
      return;
    }
    // 引用一覧のカードも対象。ここを漏らすと引用画面でいいねが戻って見える
    const q = quotes.find((t) => t.id === id);
    if (q) {
      updater(q);
      quotes = [...quotes];
    }
  }

  async function handleToggleLike(id: number) {
    findAndUpdate(id, (t) => {
      t.isLiked = !t.isLiked;
      t.likeCount += t.isLiked ? 1 : -1;
    });
    const result = await toggleTweetLike(id);
    if (result) {
      findAndUpdate(id, (t) => {
        t.isLiked = result.liked;
        t.likeCount = result.likeCount;
      });
    }
  }

  async function handleToggleRetweet(id: number) {
    findAndUpdate(id, (t) => {
      t.isRetweeted = !t.isRetweeted;
      t.retweetCount += t.isRetweeted ? 1 : -1;
    });
    const result = await toggleTweetRetweet(id);
    if (result) {
      findAndUpdate(id, (t) => {
        t.isRetweeted = result.retweeted;
        t.retweetCount = result.retweetCount;
      });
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
    if (!(await deleteTweetById(id))) return;
    if (tweet && tweet.id === id) {
      onBack();
      return;
    }
    replies = replies.filter((t) => t.id !== id);
  }
</script>

{#if showQuotes}
  <!-- 引用一覧。返信の下にぶら下げず画面を丸ごと差し替える -->
  <div class="h-full flex flex-col min-h-0 bg-white dark:bg-black">
    <Navbar title="引用" class="pt-12 sticky pb-2">
      {#snippet left()}
        <NavbarBackLink text="戻る" onclick={() => (showQuotes = false)} />
      {/snippet}
    </Navbar>

    <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
      {#if !quotesLoaded}
        <div class="flex items-center justify-center py-16">
          <ion-icon
            name="ellipsis-horizontal"
            class="text-2xl text-gray-300 dark:text-gray-600"
          ></ion-icon>
        </div>
      {:else}
        {#each quotes as q (q.id)}
          <TweetCard
            tweet={q}
            onOpenDetail={openFromQuotes}
            {onOpenProfile}
            onToggleLike={handleToggleLike}
            onToggleRetweet={handleToggleRetweet}
            onDelete={requestDelete}
            {onHashtagClick}
            {onOpenImage}
            onReply={onOpenReplyCompose}
            onQuote={onOpenQuoteCompose}
          />
        {:else}
          <div class="px-4 py-10 text-center text-sm text-gray-400 dark:text-gray-500">
            引用はまだありません
          </div>
        {/each}
      {/if}
    </div>
  </div>
{:else}
<div class="h-full flex flex-col min-h-0 bg-white dark:bg-black">
  <Navbar title="ツイート" class="pt-12 sticky pb-2">
    {#snippet left()}
      <NavbarBackLink text="戻る" onclick={onBack} />
    {/snippet}
  </Navbar>

  <div bind:this={scrollEl} class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-6">
    {#if loading}
      <div class="flex items-center justify-center py-16">
        <div
          class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if !tweet}
      <Block strong inset class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4">
        このツイートは削除されました
      </Block>
    {:else}
      <!-- 祖先チェーン。上へスクロールすれば元の親ツイートまで辿れる -->
      {#each ancestors as a (a.id)}
        <TweetCard
          tweet={a}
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
      {/each}

      <div bind:this={focusEl}>
      <!-- 主役のツイート自身を押しても遷移させない（onOpenDetail を潰す）。
           ただし引用元は開けるようにする。潰したハンドラを引用元にも使うと、
           引用元をクリックしても何も起きなくなる。 -->
      <TweetCard
        tweet={tweet}
        onOpenDetail={() => {}}
        onOpenQuoted={onOpenDetail}
        {onOpenProfile}
        onToggleLike={handleToggleLike}
        onToggleRetweet={handleToggleRetweet}
        onDelete={requestDelete}
        {onHashtagClick}
        {onOpenImage}
        onReply={onOpenReplyCompose}
        onQuote={onOpenQuoteCompose}
      />
      </div>

      <div class="flex items-center justify-between px-4 py-3">
        <span class="ml-2 text-sm text-gray-500 dark:text-gray-300">返信をみる</span>
        <!-- 引用は件数が多くなりうるので、インラインではなく画面ごと切り替える -->
        <button
          class="text-sm font-semibold text-sky-500 active:opacity-60"
          onclick={() => (showQuotes = true)}
        >
          引用を表示 ›
        </button>
      </div>

      <div class="border-t border-gray-100 dark:border-white/10">
        {#each replies as item (item.id)}
          <TweetCard
            tweet={item}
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
        {:else}
          <div class="px-4 py-8 text-center text-sm text-gray-400 dark:text-gray-500">
            返信はまだありません
          </div>
        {/each}
      </div>
    {/if}
  </div>
</div>
{/if}

<DeleteConfirmDialog
  opened={pendingDeleteId !== null}
  onConfirm={confirmDelete}
  onCancel={cancelDelete}
/>
