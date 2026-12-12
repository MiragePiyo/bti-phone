<script lang="ts">
  import { Sheet } from "konsta/svelte";
  import type { ProfileTarget, Tweet } from "./types";
  import { formatRelativeTime } from "../../../utils/datetime";
  import { fetchNui } from "../../../utils/fetchNui";

  interface Props {
    tweet: Tweet;
    onOpenDetail: (id: number) => void;
    // 引用リツイートの引用元を開く。**詳細画面では onOpenDetail が無効化されるため、
    // 引用元まで道連れで開けなくなる。**別の口を用意して逃がす。
    // 省略時は onOpenDetail に委ねる（一覧では同じ動きでよい）
    onOpenQuoted?: (id: number) => void;
    onOpenProfile: (target: ProfileTarget) => void;
    onToggleLike: (id: number) => void;
    onToggleRetweet: (id: number) => void;
    onDelete: (id: number) => void;
    onHashtagClick?: (tag: string) => void;
    onOpenImage?: (url: string) => void;
    // 返信アイコンタップ時: 詳細画面を経由せず直接返信作成へポップアップ表示する
    onReply: (tweet: Tweet) => void;
    // 「引用してりぴよったー」選択時: 詳細画面を経由せず引用作成へポップアップ表示する
    onQuote: (tweet: Tweet) => void;
    // profileスコープでretweetedとして返ってきたツイートに表示する「〇〇さんがりぴよったー」の主語
    retweetedByName?: string;
    // スレッドの途中（下に自分の返信が続く）では区切り線を出さない。
    // 線が入ると親と返信が別の投稿に見えて、つながりが読み取れなくなる
    hideDivider?: boolean;
    // アバター下に縦線を引く（下に自分の返信が続くことを示す）
    threadLine?: boolean;
  }

  let {
    tweet,
    onOpenDetail,
    onOpenQuoted,
    onOpenProfile,
    onToggleLike,
    onToggleRetweet,
    onDelete,
    onHashtagClick,
    onOpenImage,
    onReply,
    onQuote,
    retweetedByName,
    hideDivider = false,
    threadLine = false,
  }: Props = $props();

  let avatarError = $state(false);
  let quoteAvatarError = $state(false);
  // りぴよったーボタンタップ時に「りぴよったー」か「引用してりぴよったー」を選ばせるシート
  let retweetSheetOpen = $state(false);

  function openAuthorProfile() {
    onOpenProfile({
      citizenid: tweet.citizenid,
      name: tweet.authorName,
      avatar: tweet.authorAvatar,
    });
  }

  function chooseRetweet() {
    retweetSheetOpen = false;
    onToggleRetweet(tweet.id);
  }

  function chooseQuote() {
    retweetSheetOpen = false;
    onQuote(tweet);
  }

  // ハッシュタグ/メンションをトークナイズしてチップ/強調表示にする（{@html}は使わずXSS対策）
  let tokens = $derived.by(() => {
    const parts: { type: "text" | "hashtag" | "mention"; value: string }[] = [];
    const regex = /(#[^\s#]+|@[^\s@]+)/gu;
    let lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = regex.exec(tweet.content))) {
      if (match.index > lastIndex) {
        parts.push({
          type: "text",
          value: tweet.content.slice(lastIndex, match.index),
        });
      }
      const token = match[0];
      parts.push({
        type: token.startsWith("#") ? "hashtag" : "mention",
        value: token,
      });
      lastIndex = match.index + token.length;
    }
    if (lastIndex < tweet.content.length) {
      parts.push({ type: "text", value: tweet.content.slice(lastIndex) });
    }
    return parts;
  });
</script>

<div
  class="px-4 pt-3 {hideDivider
    ? ''
    : 'border-b border-gray-100 dark:border-white/10'}"
>
  {#if retweetedByName}
    <div
      class="flex items-center gap-1.5 pl-14 -mt-1 mb-1.5 text-xs text-gray-400"
    >
      <ion-icon name="repeat-outline" style="font-size: 13px;"></ion-icon>
      <span>{retweetedByName}さんがりぴよったー</span>
    </div>
  {/if}
  <!-- カード全体(本文以外の余白を含む)のタップは詳細画面への遷移。
       プロフィールを開くのはアバターの丸アイコンと名前だけに限定し、
       アバター下の余白タップで意図せずプロフィールが開く問題を防ぐ。
       内側の各ボタンは stopPropagation でこの遷移を抑止する。 -->
  <div
    class="flex gap-3 pb-3 cursor-pointer"
    role="button"
    tabindex="0"
    onclick={() => onOpenDetail(tweet.id)}
    onkeydown={(e) => {
      if (e.key === "Enter") onOpenDetail(tweet.id);
    }}
  >
    <div class="w-11 shrink-0 relative">
      {#if threadLine}
        <!-- 親と返信をつなぐ縦線。アバターの真下から次のアバターの直上まで。
             カード下端(-bottom-3 で pb-3 を打ち消す)で止めるので、
             返信のアイコンとの間だけに線が引かれる -->
        <span
          class="absolute left-1/2 -translate-x-1/2 top-12 -bottom-3 w-0.5 rounded-full bg-gray-200 dark:bg-white/15 pointer-events-none"
        ></span>
      {/if}
      <button
        class="w-11 h-11 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-base overflow-hidden"
        onclick={(e) => {
          e.stopPropagation();
          openAuthorProfile();
        }}
        aria-label={tweet.authorName}
      >
        {#if tweet.authorAvatar && !avatarError}
          <img
            src={tweet.authorAvatar}
            alt={tweet.authorName}
            class="w-full h-full object-cover"
            onerror={() => (avatarError = true)}
          />
        {:else}
          <span>{tweet.authorName.charAt(0)}</span>
        {/if}
      </button>
    </div>

    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-1.5 pr-6">
        <button
          class="font-semibold text-[15px] text-gray-900 dark:text-white truncate"
          onclick={(e) => {
            e.stopPropagation();
            openAuthorProfile();
          }}
        >
          {tweet.authorName}
        </button>
        {#if tweet.authorOfficial}
          <ion-icon
            name="checkmark-circle"
            class="text-sky-500 text-[15px] shrink-0"
            role="img"
            aria-label="公式"
            title="公式"
          ></ion-icon>
        {/if}
        {#if tweet.authorId}
          <span class="text-xs text-gray-400 truncate">@{tweet.authorId}</span>
        {/if}
        <span class="text-xs text-gray-400 shrink-0"
          >・{formatRelativeTime(tweet.createdAt)}</span
        >
        {#if tweet.isMine}
          <button
            class="ml-auto flex items-center text-xs active:text-red-500 text-gray-400"
            onclick={(e) => {
              e.stopPropagation();
              onDelete(tweet.id);
            }}
            aria-label="削除"
          >
            <ion-icon name="trash-outline" style="font-size: 16px;"></ion-icon>
          </button>
        {/if}
      </div>

      <div class="mt-0.5">
        {#if tweet.content}
          <p
            class="text-[15px] text-gray-900 dark:text-white whitespace-pre-wrap wrap-break-word leading-snug"
          >
            {#each tokens as token, i (i)}
              {#if token.type === "hashtag"}
                <span
                  class="text-sky-500"
                  role="button"
                  tabindex="0"
                  onclick={(e) => {
                    e.stopPropagation();
                    onHashtagClick?.(token.value.slice(1));
                  }}
                  onkeydown={(e) => {
                    if (e.key === "Enter") {
                      e.stopPropagation();
                      onHashtagClick?.(token.value.slice(1));
                    }
                  }}>{token.value}</span
                >
              {:else if token.type === "mention"}
                <span class="text-sky-500">{token.value}</span>
              {:else}{token.value}{/if}
            {/each}
          </p>
        {/if}

        {#if tweet.imageUrl && tweet.mediaType === "video"}
          <div
            class="mt-2 rounded-2xl overflow-hidden border border-gray-100 dark:border-white/10"
            onclick={(e) => e.stopPropagation()}
            role="presentation"
          >
            <!-- svelte-ignore a11y_media_has_caption -->
            <video src={tweet.imageUrl} controls class="w-full max-h-72 object-cover"></video>
          </div>
        {:else if tweet.imageUrl}
          <div
            class="mt-2 rounded-2xl overflow-hidden border border-gray-100 dark:border-white/10"
          >
            <button
              type="button"
              class="block w-full"
              onclick={(e) => {
                e.stopPropagation();
                onOpenImage?.(tweet.imageUrl!);
              }}
            >
              <img
                src={tweet.imageUrl}
                alt="添付画像"
                class="w-full max-h-72 object-cover"
              />
            </button>
          </div>
        {/if}

        <!-- 引用リツイートの埋め込みカード。引用元が削除済みの場合はquotedTweetが無いため
             削除済み表示に切り替える -->
        {#if tweet.quoteTweetId}
          {#if tweet.quotedTweet}
            {@const q = tweet.quotedTweet}
            <button
              type="button"
              class="mt-2 w-full text-left rounded-2xl border border-gray-200 dark:border-white/15 overflow-hidden active:bg-gray-50 dark:active:bg-white/5"
              onclick={(e) => {
                e.stopPropagation();
                (onOpenQuoted ?? onOpenDetail)(q.id);
              }}
            >
              <div class="px-3 pt-2.5 flex items-center gap-1.5">
                <div
                  class="w-5 h-5 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-2xs overflow-hidden shrink-0"
                >
                  {#if q.authorAvatar && !quoteAvatarError}
                    <img
                      src={q.authorAvatar}
                      alt={q.authorName}
                      class="w-full h-full object-cover"
                      onerror={() => (quoteAvatarError = true)}
                    />
                  {:else}
                    <span>{q.authorName.charAt(0)}</span>
                  {/if}
                </div>
                <span class="font-semibold text-[13px] text-gray-900 dark:text-white truncate">
                  {q.authorName}
                </span>
                {#if q.authorOfficial}
                  <ion-icon
                    name="checkmark-circle"
                    class="text-sky-500 text-[13px] shrink-0"
                    role="img"
                    aria-label="公式"
                    title="公式"
                  ></ion-icon>
                {/if}
                {#if q.authorId}
                  <span class="text-[11px] text-gray-400 truncate">@{q.authorId}</span>
                {/if}
                <span class="text-[11px] text-gray-400 shrink-0"
                  >・{formatRelativeTime(q.createdAt)}</span
                >
              </div>
              {#if q.content}
                <p
                  class="px-3 pt-1 text-[13px] text-gray-900 dark:text-white whitespace-pre-wrap wrap-break-word leading-snug"
                >
                  {q.content}
                </p>
              {/if}
              {#if q.imageUrl && q.mediaType === "video"}
                <div class="relative mt-2">
                  <!-- svelte-ignore a11y_media_has_caption -->
                  <video src={q.imageUrl} muted class="w-full max-h-56 object-cover pointer-events-none"
                  ></video>
                  <span
                    class="absolute inset-0 flex items-center justify-center bg-black/10 text-white pointer-events-none"
                  >
                    <ion-icon name="play-circle" style="font-size: 32px;"></ion-icon>
                  </span>
                </div>
              {:else if q.imageUrl}
                <img
                  src={q.imageUrl}
                  alt="引用元の添付画像"
                  class="w-full max-h-56 object-cover mt-2"
                />
              {:else}
                <div class="h-2.5"></div>
              {/if}
            </button>
          {:else}
            <div
              class="mt-2 w-full rounded-2xl border border-gray-200 dark:border-white/15 px-3 py-3 text-[13px] text-gray-400 dark:text-gray-500"
            >
              このツイートは削除されました
            </div>
          {/if}
        {/if}
      </div>

      <!-- エンゲージメント行: 返信・りぴよ・いいねの3つは justify-between で均等な間隔を
           空けて配置し、リンクとインプレッションだけは隣接するグループとして右端にまとめる
           （返信 <-> りぴよ <-> いいね <-> リンク インプレッション）。
           max-w-60 で画像より少し狭めて間隔を詰め、インプレッションの数字は
           min-w-8 で領域を広めに確保して桁が増えても窮屈にならないようにする。
           各ボタンは固定幅(w-12)にしてカウントの桁数で位置がずれるのを防ぐ。 -->
      <div class="flex items-center justify-between mt-2 ml-2 max-w-68 text-gray-400">
        <button
          class="w-12 flex items-center gap-1.5 text-xs active:text-sky-500"
          onclick={(e) => {
            e.stopPropagation();
            onReply(tweet);
          }}
        >
          <ion-icon name="chatbubble-outline" style="font-size: 16px;"
          ></ion-icon>
          {#if tweet.replyCount > 0}<span>{tweet.replyCount}</span>{/if}
        </button>
        <button
          class="w-12 flex items-center gap-1.5 text-xs {tweet.isRetweeted
            ? 'text-green-500'
            : ''} active:text-green-500"
          onclick={(e) => {
            e.stopPropagation();
            retweetSheetOpen = true;
          }}
        >
          <ion-icon name="repeat-outline" style="font-size: 16px;"></ion-icon>
          {#if tweet.retweetCount > 0}<span>{tweet.retweetCount}</span>{/if}
        </button>
        <button
          class="w-12 flex items-center gap-1.5 text-xs {tweet.isLiked
            ? 'text-rose-500'
            : ''} active:text-rose-500"
          onclick={(e) => {
            e.stopPropagation();
            onToggleLike(tweet.id);
          }}
        >
          <ion-icon
            name={tweet.isLiked ? "heart" : "heart-outline"}
            style="font-size: 16px;"
          ></ion-icon>
          {#if tweet.likeCount > 0}<span>{tweet.likeCount}</span>{/if}
        </button>
        <!-- リンク取得とインプレッションは隣接するグループとして扱う（間隔を詰める） -->
        <div class="flex items-center gap-3">
          <!-- リンク取得ボタン -->
          <button
            class="flex items-center text-xs active:text-sky-500"
            onclick={(e) => {
              e.stopPropagation();
              fetchNui("copyPiyotterLink", { publicId: tweet.publicId });
            }}
            aria-label="リンクを取得"
          >
            <ion-icon name="link-outline" style="font-size: 16px;"></ion-icon>
          </button>
          <div class="flex items-center gap-1.5 text-xs min-w-8" title="インプレッション">
            <ion-icon name="stats-chart" style="font-size: 14px;"></ion-icon>
            <span>{tweet.impressionCount}</span>
          </div>
        </div>
      </div>
    </div>
  </div>
</div>

<!-- りぴよったー選択シート: 「りぴよったー」か「引用してりぴよったー」かを選ばせる -->
<Sheet
  class="rounded-t-2xl {retweetSheetOpen ? '' : 'invisible'}"
  opened={retweetSheetOpen}
  onBackdropClick={() => (retweetSheetOpen = false)}
>
  <div class="p-2 pb-8">
    <button
      class="w-full flex items-center gap-3 px-3 py-3 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
      onclick={chooseRetweet}
    >
      <ion-icon
        name="repeat-outline"
        class={tweet.isRetweeted ? "text-green-500" : "text-gray-500 dark:text-gray-300"}
        style="font-size: 20px;"
      ></ion-icon>
      <span class="text-[15px] text-gray-900 dark:text-white">
        {tweet.isRetweeted ? "りぴよったーを取り消す" : "りぴよったー"}
      </span>
    </button>
    <button
      class="w-full flex items-center gap-3 px-3 py-3 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
      onclick={chooseQuote}
    >
      <ion-icon
        name="create-outline"
        class="text-gray-500 dark:text-gray-300"
        style="font-size: 20px;"
      ></ion-icon>
      <span class="text-[15px] text-gray-900 dark:text-white">引用してりぴよったー</span>
    </button>
  </div>
</Sheet>
