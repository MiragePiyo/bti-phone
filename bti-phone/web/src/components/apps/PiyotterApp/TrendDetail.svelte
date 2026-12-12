<script lang="ts">
  // トレンドの詳細画面。実際のXの「ニュース記事」ページに寄せている。
  //
  // 見出し・要約はLLMが書くが、件数(postCount)と分類(category)は
  // 埋め込みのクラスタリングが決定的に出した実数・実ラベル。
  // 生成物と実測値が混ざるので、末尾に注意書きを出して区別できるようにしている。
  import type { AiTrend } from "./types";

  let {
    trend,
    updatedAt = null,
    onBack,
    onViewPosts,
  }: {
    trend: AiTrend;
    updatedAt?: string | null;
    onBack: () => void;
    /** クラスタの実IDで投稿一覧を開く。見出しでのキーワード検索は当たらない */
    onViewPosts: (trend: AiTrend) => void;
  } = $props();

  // 'YYYY-MM-DD HH:mm:ss' を「N分前」に変換する。
  // サーバーはこの形式の文字列で返すので、Date に食わせる前に T 区切りへ直す
  // （Safari 系は 'YYYY-MM-DD HH:mm:ss' をパースできない）。
  function relativeTime(s: string | null): string {
    if (!s) return "更新時刻不明";
    const t = new Date(s.replace(" ", "T")).getTime();
    if (Number.isNaN(t)) return "更新時刻不明";
    const diff = Math.max(0, Date.now() - t);
    const min = Math.floor(diff / 60000);
    if (min < 1) return "たった今";
    if (min < 60) return `${min}分前`;
    const h = Math.floor(min / 60);
    if (h < 24) return `${h}時間前`;
    return `${Math.floor(h / 24)}日前`;
  }
</script>

<div class="h-full overflow-y-auto no-scrollbar bg-white dark:bg-black">
  <div
    class="sticky top-0 z-10 flex items-center gap-4 px-4 py-3 bg-white/90 dark:bg-black/90 backdrop-blur"
  >
    <button
      class="shrink-0 active:opacity-60"
      aria-label="戻る"
      onclick={onBack}
    >
      <ion-icon
        name="arrow-back-outline"
        class="text-gray-900 dark:text-white"
        style="font-size: 22px;"
      ></ion-icon>
    </button>
  </div>

  <div class="px-4 pb-10">
    <h1
      class="text-2xl font-extrabold leading-snug text-gray-900 dark:text-white"
    >
      {trend.topic}
    </h1>

    <p class="mt-2 text-xs text-gray-500 dark:text-gray-400">
      最終更新: {relativeTime(updatedAt)}
    </p>

    <p
      class="mt-4 text-[15px] leading-relaxed text-gray-800 dark:text-gray-100"
    >
      {trend.summary}
    </p>

    <button
      class="mt-6 w-full rounded-xl border border-gray-200 dark:border-white/15 py-2.5 text-sm font-semibold text-gray-900 dark:text-white active:bg-gray-100 dark:active:bg-white/5"
      onclick={() => onViewPosts(trend)}
    >
      この話題の投稿を見る（{trend.tweetIds?.length ?? trend.postCount}件）
    </button>

    <!-- 生成物であることの明示。実在のXも同種の注記を出している -->
    <p class="mt-6 text-[11px] leading-relaxed text-gray-400 dark:text-gray-600">
      このまとめは、ぴよったーの投稿をAIが要約したものです。
      時間の経過とともに新しくなります。AIは間違えることがあるため、
      内容が事実かどうかを確認してください。
    </p>
  </div>
</div>
