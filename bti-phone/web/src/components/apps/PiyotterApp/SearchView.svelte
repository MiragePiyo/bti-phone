<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { Block, Chip } from "konsta/svelte";
  import TweetCard from "./TweetCard.svelte";
  import DeleteConfirmDialog from "./DeleteConfirmDialog.svelte";
  import { toggleTweetLike, toggleTweetRetweet, deleteTweetById } from "./tweetActions";
  import TrendDetail from "./TrendDetail.svelte";
  import type {
    AiTrend,
    AiTrendResponse,
    ProfileTarget,
    TrendingHashtag,
    Tweet,
  } from "./types";

  interface Props {
    keyword: string;
    seed: { query: string } | null;
    onOpenDetail: (id: number) => void;
    onOpenProfile: (target: ProfileTarget) => void;
    onOpenImage: (url: string) => void;
    onOpenReplyCompose: (tweet: Tweet) => void;
    onOpenQuoteCompose: (tweet: Tweet) => void;
  }

  let {
    keyword = $bindable(""),
    seed,
    onOpenDetail,
    onOpenProfile,
    onOpenImage,
    onOpenReplyCompose,
    onOpenQuoteCompose,
  }: Props = $props();

  let results: Tweet[] = $state([]);
  let searching = $state(false);
  let hasSearched = $state(false);
  let trending: TrendingHashtag[] = $state([]);
  let loadingTrending = $state(true);
  let aiTrends: AiTrend[] = $state([]);
  let aiTrendsUpdatedAt = $state<string | null>(null);
  // 詳細画面に出しているトレンド。null なら一覧表示
  let openedTrend = $state<AiTrend | null>(null);
  let loadingAiTrends = $state(true);
  let pendingDeleteId: number | null = $state(null);

  async function loadTrending() {
    loadingTrending = true;
    try {
      const res = await fetchNui<TrendingHashtag[]>("getTrendingHashtags");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      trending = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load trending hashtags:", e);
    } finally {
      loadingTrending = false;
    }
  }

  async function loadAiTrends() {
    loadingAiTrends = true;
    try {
      const res = await fetchNui<AiTrendResponse>("getAiTrends");
      // Lua の空テーブルが {} で来る事故に備えて配列であることを必ず確認する
      aiTrends = Array.isArray(res?.trends) ? res.trends : [];
      aiTrendsUpdatedAt = res?.updatedAt ?? null;
    } catch (e) {
      console.error("Failed to load AI trends:", e);
    } finally {
      loadingAiTrends = false;
    }
  }

  $effect(() => {
    loadTrending();
    loadAiTrends();
  });

  // ホーム/プロフィール等のハッシュタグタップから遷移してきた場合、その語句で自動検索する
  $effect(() => {
    if (seed) {
      keyword = seed.query;
    }
  });

  // 検索語句（Navbarのsubnavbarに配置されたSearchbarで入力される）の変化に応じて検索を実行する
  $effect(() => {
    runSearch(keyword);
  });

  async function runSearch(q: string) {
    const trimmed = q.trim();
    if (!trimmed) {
      results = [];
      hasSearched = false;
      return;
    }
    searching = true;
    hasSearched = true;
    try {
      const res = await fetchNui<{ tweets: Tweet[] }>("getTweets", {
        scope: "search",
        keyword: trimmed,
      });
      results = Array.isArray(res?.tweets) ? res.tweets : [];
    } catch (e) {
      console.error("Failed to search tweets:", e);
    } finally {
      searching = false;
    }
  }

  /**
   * トレンドの「この話題の投稿を見る」。
   * 見出しはAIが付けたもので本文には一語も含まれないため、
   * キーワード検索に流すと必ず0件になる。クラスタの実IDで直接引く。
   */
  async function openTrendPosts(trend: AiTrend) {
    const ids = Array.isArray(trend.tweetIds) ? trend.tweetIds : [];
    openedTrend = null;
    // keyword は触らない。ここへ見出しを入れると runSearch の $effect が走って
    // 結果を上書きしてしまううえ、本文に無い語なので必ず0件になる
    hasSearched = true;
    if (ids.length === 0) {
      // 分析が古くIDを持っていない場合。0件表示にして誤検索へ流さない
      results = [];
      return;
    }
    searching = true;
    try {
      const res = await fetchNui<{ tweets: Tweet[] }>("getTweets", {
        scope: "ids",
        ids,
      });
      results = Array.isArray(res?.tweets) ? res.tweets : [];
    } catch (e) {
      console.error("Failed to load trend posts:", e);
      results = [];
    } finally {
      searching = false;
    }
  }

  function openHashtag(tag: string) {
    keyword = `#${tag}`;
  }

  async function handleToggleLike(id: number) {
    const target = results.find((t) => t.id === id);
    if (!target) return;
    target.isLiked = !target.isLiked;
    target.likeCount += target.isLiked ? 1 : -1;
    results = [...results];
    const result = await toggleTweetLike(id);
    if (result) {
      target.isLiked = result.liked;
      target.likeCount = result.likeCount;
      results = [...results];
    }
  }

  async function handleToggleRetweet(id: number) {
    const target = results.find((t) => t.id === id);
    if (!target) return;
    target.isRetweeted = !target.isRetweeted;
    target.retweetCount += target.isRetweeted ? 1 : -1;
    results = [...results];
    const result = await toggleTweetRetweet(id);
    if (result) {
      target.isRetweeted = result.retweeted;
      target.retweetCount = result.retweetCount;
      results = [...results];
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
      results = results.filter((t) => t.id !== id);
    }
  }
</script>

{#if openedTrend}
  <!-- トレンド詳細は一覧を丸ごと差し替える（Xと同じ全画面遷移） -->
  <div class="flex-1 min-h-0">
    <TrendDetail
      trend={openedTrend}
      updatedAt={aiTrendsUpdatedAt}
      onBack={() => (openedTrend = null)}
      onViewPosts={openTrendPosts}
    />
  </div>
{:else}
<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
  {#if !hasSearched}
    <div class="px-4 pt-3 pb-1 text-xs font-semibold text-gray-400 uppercase">トレンド</div>
    {#if loadingTrending}
      <div class="flex items-center justify-center py-10">
        <div
          class="w-6 h-6 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if trending.length === 0}
      <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm my-2">
        まだハッシュタグがありません
      </Block>
    {:else}
      <div class="px-3 flex flex-wrap gap-2 pb-4">
        {#each trending as t (t.tag)}
          <Chip
            component="button"
            onClick={() => openHashtag(t.tag)}
            class="bg-sky-500/10 text-sky-600 dark:text-sky-400"
          >
            #{t.tag}<span class="opacity-60 ml-1">{t.count}</span>
          </Chip>
        {/each}
      </div>
    {/if}

    {#if loadingAiTrends}
      <div class="flex items-center justify-center py-6">
        <div
          class="w-5 h-5 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if aiTrends.length > 0}
      <div class="px-4 pt-1 pb-1 text-xs font-semibold text-gray-400 uppercase">
        AIトレンド分析
      </div>
      <Block strong inset class="my-2">
        <ul class="divide-y divide-gray-200 dark:divide-gray-700">
          {#each aiTrends as t, i (t.topic + i)}
            <li class="first:pt-0 last:pb-0">
              <!-- タップで詳細（AIのまとめ）へ。実際のXの「ニュース」項目と同じ挙動 -->
              <button
                class="w-full py-2.5 text-left active:bg-gray-100 dark:active:bg-white/5"
                onclick={() => (openedTrend = t)}
              >
                <div class="flex items-start justify-between gap-2">
                  <div class="min-w-0">
                    <!-- 分類は埋め込みが決定的に付けたラベル。LLMの生成物ではない -->
                    <div class="text-[11px] text-gray-500 dark:text-gray-400">
                      {t.category}・トレンド
                    </div>
                    <div
                      class="font-bold text-[15px] text-gray-900 dark:text-white truncate mt-0.5"
                    >
                      {t.topic}
                    </div>
                    <!-- 件数はクラスタに含まれる実際の投稿数 -->
                    <div class="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">
                      {t.postCount}件のポスト
                    </div>
                  </div>
                  <ion-icon
                    name="chevron-forward-outline"
                    class="text-gray-300 dark:text-gray-600 shrink-0 mt-1"
                    style="font-size: 14px;"
                  ></ion-icon>
                </div>
              </button>
            </li>
          {/each}
        </ul>
      </Block>
    {/if}
  {:else if searching}
    <div class="flex items-center justify-center py-16">
      <div
        class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if results.length === 0}
    <Block strong inset class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4">
      該当するツイートが見つかりませんでした
    </Block>
  {:else}
    {#each results as tweet (tweet.id)}
      <TweetCard
        {tweet}
        {onOpenDetail}
        {onOpenProfile}
        onToggleLike={handleToggleLike}
        onToggleRetweet={handleToggleRetweet}
        onDelete={requestDelete}
        onHashtagClick={openHashtag}
        {onOpenImage}
        onReply={onOpenReplyCompose}
        onQuote={onOpenQuoteCompose}
      />
    {/each}
  {/if}
</div>
{/if}

<DeleteConfirmDialog
  opened={pendingDeleteId !== null}
  onConfirm={confirmDelete}
  onCancel={cancelDelete}
/>
