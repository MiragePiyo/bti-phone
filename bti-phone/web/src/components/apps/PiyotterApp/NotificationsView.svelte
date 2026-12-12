<script lang="ts" module>
  // モジュールスコープ = タブ切替でNotificationsViewが破棄・再マウントされても保持される。
  // 一度「確認済み」にした通知IDはサーバー側の反映タイミングに関わらず必ず白背景で
  // 表示し続けるための保険（他ページへ移動して戻ってきた通知は全て確認済み表示にする）。
  const confirmedActivityIds = new Set<number>();
</script>

<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { formatRelativeTime } from "../../../utils/datetime";
  import { Block } from "konsta/svelte";
  import type { TweetActivity } from "./types";

  interface Props {
    onOpenDetail: (id: number) => void;
    onRead: () => void;
  }

  let { onOpenDetail, onRead }: Props = $props();

  let activities: TweetActivity[] = $state([]);
  let loading = $state(true);

  const typeMeta: Record<
    TweetActivity["type"],
    { icon: string; bg: string; color: string; verb: string }
  > = {
    reply: {
      icon: "chatbubble",
      bg: "bg-sky-500/10",
      color: "text-sky-500",
      verb: "返信しました",
    },
    mention: {
      icon: "at",
      bg: "bg-sky-500/10",
      color: "text-sky-500",
      verb: "あなたをメンションしました",
    },
    like: {
      icon: "heart",
      bg: "bg-rose-500/10",
      color: "text-rose-500",
      verb: "いいねしました",
    },
    retweet: {
      icon: "repeat",
      bg: "bg-green-500/10",
      color: "text-green-500",
      verb: "りぴよったーしました",
    },
  };

  async function load() {
    loading = true;
    try {
      const res = await fetchNui<TweetActivity[]>("getTweetActivities");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      const fetched = Array.isArray(res) ? res : [];
      // 過去の訪問で確認済みにした通知は、サーバー反映のタイミングに関わらず白背景で表示する
      activities = fetched.map((a) => ({
        ...a,
        isRead: a.isRead || confirmedActivityIds.has(a.id),
      }));
    } catch (e) {
      console.error("Failed to load activities:", e);
    } finally {
      loading = false;
    }
  }

  onMount(async () => {
    await load();
    // 通知タブを開いた時点で一括既読化する
    await fetchNui("markTweetActivitiesRead");
    // 今回表示した通知は、次回以降の訪問で必ず確認済み(白背景)として表示されるよう記録する
    for (const a of activities) confirmedActivityIds.add(a.id);
    onRead();
  });
</script>

<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
  {#if loading}
    <div class="flex items-center justify-center py-16">
      <div
        class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if activities.length === 0}
    <Block
      strong
      inset
      class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4"
    >
      <ion-icon name="notifications-outline" style="font-size: 44px;"></ion-icon>
      <p class="mt-2">通知はまだありません</p>
    </Block>
  {:else}
    {#each activities as activity (activity.id)}
      {@const meta = typeMeta[activity.type]}
      <button
        class="w-full flex items-center gap-3 px-4 py-3 border-b border-gray-100 dark:border-white/10 text-left {activity.isRead
          ? ''
          : 'bg-sky-50 dark:bg-sky-500/5'}"
        onclick={() => onOpenDetail(activity.tweetId)}
      >
        {#if activity.actorAvatar}
          <div
            class="w-9 h-9 rounded-full overflow-hidden flex-shrink-0 bg-gray-200 dark:bg-white/10 relative"
          >
            <img
              src={activity.actorAvatar}
              alt={activity.actorName}
              class="w-full h-full object-cover"
              onerror={(e) => {
                const img = e.currentTarget as HTMLImageElement;
                img.style.display = "none";
              }}
            />
            <div
              class="absolute bottom-0 right-0 w-4 h-4 rounded-full flex items-center justify-center {meta.bg} {meta.color} border border-white dark:border-[#1C1C1E]"
            >
              <ion-icon name={meta.icon} style="font-size: 10px;"></ion-icon>
            </div>
          </div>
        {:else}
          <div
            class="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 {meta.bg} {meta.color}"
          >
            <ion-icon name={meta.icon} style="font-size: 18px;"></ion-icon>
          </div>
        {/if}
        <div class="flex-1 min-w-0">
          <p class="text-sm text-gray-900 dark:text-white">
            <span class="font-semibold">{activity.actorName}</span>さんが{meta.verb}
          </p>
          <p class="text-xs text-gray-400 mt-0.5">{formatRelativeTime(activity.createdAt)}</p>
        </div>
      </button>
    {/each}
  {/if}
</div>
