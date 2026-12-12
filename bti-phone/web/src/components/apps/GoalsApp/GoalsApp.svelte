<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import {
    Page,
    Navbar,
    Preloader,
    Block,
    BlockTitle,
    Tabbar,
    TabbarLink,
    ToolbarPane,
    Button,
  } from "konsta/svelte";
  import DonutChart from "./DonutChart.svelte";
  import GoalCard from "./GoalCard.svelte";
  import GoalDetailSheet from "./GoalDetailSheet.svelte";
  import {
    formatReward,
    groupLadders,
    type GoalCategory,
    type GoalEntry,
    type GoalsPayload,
    type LadderGroup,
  } from "./goalsModel";

  type TabId = "recommended" | "pins" | "category" | "shared" | "rewards";
  type RewardFilter = "all" | "vehicle" | "item" | "unlock" | "money";

  let loading = $state(true);
  let errorMsg = $state("");
  let overall: GoalsPayload["overall"] | null = $state(null);
  let categories: GoalCategory[] = $state([]);
  let goals: GoalEntry[] = $state([]);
  let recommendedIds: string[] = $state([]);
  let activeTab = $state<TabId>("recommended");
  let activeCategoryId = $state("");
  let rewardFilter = $state<RewardFilter>("all");
  let selectedGoal: GoalEntry | null = $state(null);
  let sheetOpened = $state(false);
  let expandedLadders = $state<Record<string, boolean>>({});

  let categoryScroller: HTMLDivElement | undefined = $state();
  let rewardScroller: HTMLDivElement | undefined = $state();

  const TABS: { id: TabId; label: string; icon: string; activeIcon: string }[] = [
    { id: "recommended", label: "おすすめ", icon: "sparkles-outline", activeIcon: "sparkles" },
    { id: "pins", label: "ピン留め", icon: "pin-outline", activeIcon: "pin" },
    { id: "category", label: "カテゴリ", icon: "grid-outline", activeIcon: "grid" },
    { id: "shared", label: "みんな", icon: "people-outline", activeIcon: "people" },
    { id: "rewards", label: "報酬", icon: "gift-outline", activeIcon: "gift" },
  ];

  function slide(el: HTMLDivElement | undefined, dir: -1 | 1) {
    el?.scrollBy({ left: dir * 140, behavior: "smooth" });
  }

  function wheelPanX(node: HTMLElement) {
    const onWheel = (e: WheelEvent) => {
      if (node.scrollWidth <= node.clientWidth) return;
      e.preventDefault();
      node.scrollLeft += e.deltaY + e.deltaX;
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return {
      destroy() {
        node.removeEventListener("wheel", onWheel);
      },
    };
  }

  async function loadGoals() {
    loading = true;
    errorMsg = "";
    try {
      const res = await fetchNui<GoalsPayload | null>("getGoals");
      if (!res) {
        overall = null;
        categories = [];
        goals = [];
        recommendedIds = [];
      } else {
        overall = res.overall ?? null;
        categories = Array.isArray(res.categories) ? res.categories : [];
        goals = Array.isArray(res.goals) ? res.goals : [];
        recommendedIds = Array.isArray(res.recommended) ? res.recommended : [];
        if (!activeCategoryId && categories[0]) {
          activeCategoryId = categories[0].id;
        }
      }
    } catch (err) {
      console.error("Failed to fetch goals:", err);
      errorMsg = "目標データの取得に失敗しました。";
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadGoals();
  });

  function openGoal(goal: GoalEntry) {
    if (goal.locked) return;
    selectedGoal = goal;
    sheetOpened = true;
  }

  const byId = $derived(new Map(goals.map((g) => [g.id, g])));

  const recommendedGoals = $derived(
    recommendedIds.map((id) => byId.get(id)).filter((g): g is GoalEntry => !!g),
  );

  const pinnedGoals = $derived(
    goals
      .filter((g) => g.pinned && !g.locked)
      .sort((a, b) => (a.pinSort ?? 0) - (b.pinSort ?? 0)),
  );

  const sharedGoals = $derived(goals.filter((g) => g.scope === "shared"));

  const personalInCategory = $derived(
    goals.filter(
      (g) => g.category === activeCategoryId && g.scope !== "shared",
    ),
  );

  const categoryGrouped = $derived(groupLadders(personalInCategory));

  const activeCategory = $derived(
    categories.find((c) => c.id === activeCategoryId) ?? null,
  );

  function matchesRewardFilter(goal: GoalEntry, filter: RewardFilter): boolean {
    if (goal.locked || !goal.reward) return false;
    if (filter === "all") return true;
    if (filter === "vehicle") {
      return goal.reward.kind === "vehicle" || !!goal.reward.categoryUnlock;
    }
    if (filter === "unlock") {
      return goal.reward.type === "unlock" || !!goal.reward.categoryUnlock;
    }
    return goal.reward.type === filter;
  }

  const rewardResults = $derived(
    goals.filter((g) => matchesRewardFilter(g, rewardFilter)),
  );

  function ladderSubtitle(group: LadderGroup): string {
    if (group.allDone) return "全段達成";
    const next = group.next
      ? `（次: ${group.next.target}）`
      : "";
    return `${group.current.progress}/${group.current.target}${next}`;
  }

  async function movePin(goalId: string, dir: -1 | 1) {
    const ids = pinnedGoals.map((g) => g.id);
    const i = ids.indexOf(goalId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    const swapped = [...ids];
    [swapped[i], swapped[j]] = [swapped[j], swapped[i]];
    try {
      await fetchNui("reorderGoalPins", { goalIds: swapped });
      await loadGoals();
    } catch (err) {
      console.error("reorder pins failed", err);
    }
  }
</script>

<!-- fixed 要素(Tabbar等)の containing block を、スマホの実際の表示可能領域に限定するラッパー -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
  <Page
    class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
  >
    <Navbar title="目標" class="pt-12 sticky pb-2">
      {#snippet right()}
        <button
          type="button"
          class="w-9 h-9 rounded-full flex items-center justify-center text-gray-600 dark:text-gray-300 hover:bg-black/5 dark:hover:bg-white/10 active:scale-95 transition focus:outline-none"
          onclick={loadGoals}
          aria-label="再読み込み"
        >
          <ion-icon
            name="sync-outline"
            class={loading ? "animate-spin text-blue-500" : ""}
            style="font-size: 19px;"
          ></ion-icon>
        </button>
      {/snippet}
    </Navbar>

    {#if loading}
      <div class="flex flex-col items-center justify-center text-gray-400 dark:text-zinc-500 space-y-3 py-24">
        <Preloader class="k-color-brand-blue" />
        <p class="text-xs font-semibold tracking-wide">目標データを読み込み中...</p>
      </div>
    {:else if errorMsg}
      <div class="flex flex-col items-center justify-center p-6 text-center py-24">
        <div class="w-14 h-14 mx-auto rounded-full bg-red-50 dark:bg-red-950/20 text-red-500 flex items-center justify-center">
          <ion-icon name="alert-circle-outline" style="font-size: 32px;"></ion-icon>
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-white mt-3">読み込みエラー</p>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mt-1">{errorMsg}</p>
        <Button
          large
          rounded
          class="mt-4 bg-blue-600 font-bold max-w-35"
          onclick={loadGoals}
        >
          再試行
        </Button>
      </div>
    {:else if overall === null}
      <div class="flex flex-col items-center justify-center p-6 text-center py-24">
        <div class="w-14 h-14 mx-auto rounded-full bg-gray-100 dark:bg-zinc-800 text-gray-400 flex items-center justify-center">
          <ion-icon name="trophy-outline" style="font-size: 32px;"></ion-icon>
        </div>
        <p class="text-sm font-bold text-gray-900 dark:text-white mt-3">目標システム休止中</p>
        <p class="text-xs text-gray-500 dark:text-zinc-400 mt-1">目標システムは現在利用できません。</p>
      </div>
    {:else}
      <!-- カテゴリスライドセレクタ（カテゴリタブ時） -->
      {#if activeTab === "category"}
        <div class="relative shrink-0 px-2 py-1">
          <button
            type="button"
            class="absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 dark:bg-zinc-800/95 text-gray-700 dark:text-zinc-300 shadow-md flex items-center justify-center border border-black/5 active:scale-95 transition"
            onclick={() => slide(categoryScroller, -1)}
            aria-label="前のカテゴリ"
          >
            <ion-icon name="chevron-back" style="font-size: 14px;"></ion-icon>
          </button>
          <div
            bind:this={categoryScroller}
            use:wheelPanX
            class="flex items-center gap-2 overflow-x-auto no-scrollbar touch-pan-x scroll-smooth py-1.5 px-8"
          >
            {#each categories as cat (cat.id)}
              <button
                type="button"
                class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold transition-all duration-200 active:scale-95 {activeCategoryId ===
                cat.id
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                  : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 border border-black/5 dark:border-white/5 shadow-xs'}"
                onclick={() => (activeCategoryId = cat.id)}
              >
                {cat.label}
              </button>
            {/each}
          </div>
          <button
            type="button"
            class="absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white/95 dark:bg-zinc-800/95 text-gray-700 dark:text-zinc-300 shadow-md flex items-center justify-center border border-black/5 active:scale-95 transition"
            onclick={() => slide(categoryScroller, 1)}
            aria-label="次のカテゴリ"
          >
            <ion-icon name="chevron-forward" style="font-size: 14px;"></ion-icon>
          </button>
        </div>
      {:else if activeTab === "rewards"}
        <!-- 報酬フィルタースライドセレクタ（報酬タブ時） -->
        <div class="relative shrink-0 px-2 py-1">
          <div
            bind:this={rewardScroller}
            use:wheelPanX
            class="flex items-center gap-2 overflow-x-auto no-scrollbar touch-pan-x scroll-smooth py-1.5 px-2"
          >
            {#each [
              ["all", "すべて", "apps-outline"],
              ["vehicle", "車両", "car-sport-outline"],
              ["item", "アイテム", "cube-outline"],
              ["unlock", "解禁", "key-outline"],
              ["money", "現金", "cash-outline"],
            ] as [id, label, iconName] (id)}
              <button
                type="button"
                class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5 transition-all duration-200 active:scale-95 {rewardFilter ===
                id
                  ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/30'
                  : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-400 border border-black/5 dark:border-white/5 shadow-xs'}"
                onclick={() => (rewardFilter = id as RewardFilter)}
              >
                <ion-icon name={iconName} style="font-size: 14px;"></ion-icon>
                {label}
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <!-- メインコンテンツスクロール領域（下部にTabbarと同じ余白 pb-32 を設定して隠れを防ぐ） -->
      <div class="px-4 pt-1 pb-32 space-y-3">
        {#if activeTab === "recommended"}
          <!-- 全体達成度カード -->
          <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4.5 flex flex-col items-center justify-center relative overflow-hidden">
            <div class="absolute -right-4 -bottom-4 opacity-[0.04] dark:opacity-[0.07] pointer-events-none text-gray-900 dark:text-white">
              <ion-icon name="trophy" style="font-size: 140px;"></ion-icon>
            </div>
            <div class="relative z-10 flex flex-col items-center">
              <span class="text-2xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 mb-2">
                全体の達成状況
              </span>
              <DonutChart
                percent={overall.percent}
                size={140}
                strokeWidth={12}
                color="#3b82f6"
                label={`${overall.completedCount}/${overall.totalCount} 達成`}
              />
            </div>
          </div>

          <div class="pt-1">
            <div class="flex items-center justify-between px-1 mb-2">
              <span class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                おすすめの目標
              </span>
              <span class="text-[11px] font-semibold text-gray-400 dark:text-zinc-500">
                {recommendedGoals.length} 件
              </span>
            </div>

            <div class="space-y-2.5">
              {#each recommendedGoals as goal (goal.id)}
                <GoalCard {goal} onclick={() => openGoal(goal)} />
              {:else}
                <Block strong inset class="text-center py-10 text-gray-400 dark:text-zinc-500 text-xs my-2">
                  現在おすすめできる目標はありません。
                </Block>
              {/each}
            </div>
          </div>

        {:else if activeTab === "pins"}
          <div class="pt-1">
            <div class="flex items-center justify-between px-1 mb-2">
              <span class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                ピン留め中の目標
              </span>
              <span class="text-[11px] font-semibold text-gray-400 dark:text-zinc-500">
                {pinnedGoals.length} 件
              </span>
            </div>

            <div class="space-y-2.5">
              {#each pinnedGoals as goal, i (goal.id)}
                <GoalCard
                  {goal}
                  reorder={{
                    onUp: () => movePin(goal.id, -1),
                    onDown: () => movePin(goal.id, 1),
                    isFirst: i === 0,
                    isLast: i === pinnedGoals.length - 1,
                  }}
                  onclick={() => openGoal(goal)}
                />
              {:else}
                <Block strong inset class="text-center py-12 text-gray-400 dark:text-zinc-500 text-xs my-2 mx-0 space-y-2">
                  <ion-icon name="pin-outline" style="font-size: 32px;"></ion-icon>
                  <p>ピン留めした目標はまだありません。<br />詳細画面からピン留めできます。</p>
                </Block>
              {/each}
            </div>
          </div>

        {:else if activeTab === "category"}
          <!-- カテゴリ別サマリー -->
          <div class="rounded-3xl bg-white dark:bg-zinc-900 border border-black/5 dark:border-white/5 shadow-sm p-4 flex flex-col items-center justify-center relative overflow-hidden">
            <div class="relative z-10 flex flex-col items-center">
              <span class="text-2xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 mb-1.5">
                {activeCategory?.label ?? "カテゴリ"} 達成率
              </span>
              <DonutChart
                percent={activeCategory?.percent ?? 0}
                size={110}
                strokeWidth={10}
                color={activeCategory?.color ?? "#3b82f6"}
                label={activeCategory
                  ? `${activeCategory.completedCount}/${activeCategory.totalCount}`
                  : ""}
              />
            </div>
          </div>

          <!-- カテゴリ内の目標一覧 -->
          <div class="space-y-2.5 pt-1">
            {#each categoryGrouped.ladders as group (group.ladderId)}
              <div class="space-y-1.5">
                <GoalCard
                  goal={group.current}
                  subtitle={ladderSubtitle(group)}
                  expandable
                  expanded={!!expandedLadders[group.ladderId]}
                  onclick={() => {
                    expandedLadders = {
                      ...expandedLadders,
                      [group.ladderId]: !expandedLadders[group.ladderId],
                    };
                  }}
                />
                {#if expandedLadders[group.ladderId]}
                  <div
                    class="ml-5 flex flex-col gap-2 border-l-2 border-blue-500/30 pl-3 py-1 animate-fade-in"
                  >
                    {#each group.steps as step (step.id)}
                      <GoalCard goal={step} onclick={() => openGoal(step)} />
                    {/each}
                  </div>
                {/if}
              </div>
            {/each}

            {#each categoryGrouped.standalone as goal (goal.id)}
              <GoalCard {goal} onclick={() => openGoal(goal)} />
            {/each}

            {#if categoryGrouped.ladders.length === 0 && categoryGrouped.standalone.length === 0}
              <Block strong inset class="text-center py-10 text-gray-400 dark:text-zinc-500 text-xs my-2">
                このカテゴリの目標はまだありません。
              </Block>
            {/if}
          </div>

        {:else if activeTab === "shared"}
          <div class="pt-1">
            <div class="flex items-center justify-between px-1 mb-2">
              <span class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                みんなで挑む目標
              </span>
              <span class="text-[11px] font-semibold text-gray-400 dark:text-zinc-500">
                {sharedGoals.length} 件
              </span>
            </div>

            <div class="space-y-2.5">
              {#each sharedGoals as goal (goal.id)}
                <GoalCard {goal} onclick={() => openGoal(goal)} />
              {:else}
                <Block strong inset class="text-center py-12 text-gray-400 dark:text-zinc-500 text-xs my-2 space-y-2">
                  <ion-icon name="people-outline" style="font-size: 32px;"></ion-icon>
                  <p>現在参加できるみんなの目標はありません。</p>
                </Block>
              {/each}
            </div>
          </div>

        {:else}
          <!-- 報酬タブ -->
          <div class="pt-1">
            <div class="flex items-center justify-between px-1 mb-2">
              <span class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500">
                報酬一覧
              </span>
              <span class="text-[11px] font-semibold text-gray-400 dark:text-zinc-500">
                {rewardResults.length} 件
              </span>
            </div>

            <div class="space-y-2.5">
              {#each rewardResults as goal (goal.id)}
                <GoalCard
                  {goal}
                  subtitle={formatReward(goal.reward)}
                  onclick={() => openGoal(goal)}
                />
              {:else}
                <Block strong inset class="text-center py-10 text-gray-400 dark:text-zinc-500 text-xs my-2">
                  該当する報酬の目標はありません。
                </Block>
              {/each}
            </div>
          </div>
        {/if}
      </div>
    {/if}

    <!-- iOSスタイルのフローティングタブバー -->
    {#if overall !== null && !loading && !errorMsg}
      <Tabbar labels class="left-3 right-3 bottom-3 fixed w-auto! z-20" bgClass="hidden" innerClass="h-16!">
        <ToolbarPane>
          {#each TABS as tab (tab.id)}
            <TabbarLink
              active={activeTab === tab.id}
              onclick={() => (activeTab = tab.id)}
              label={tab.label}
            >
              {#snippet icon()}
                <ion-icon
                  name={activeTab === tab.id ? tab.activeIcon : tab.icon}
                  class="text-xl"
                ></ion-icon>
              {/snippet}
            </TabbarLink>
          {/each}
        </ToolbarPane>
      </Tabbar>
    {/if}
  </Page>
</div>

<!-- 目標詳細シート -->
<GoalDetailSheet
  bind:opened={sheetOpened}
  goal={selectedGoal}
  onPinChange={loadGoals}
/>
