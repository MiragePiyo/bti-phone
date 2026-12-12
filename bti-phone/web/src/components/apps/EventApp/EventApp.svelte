<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { contactsState } from "../../../store/contacts";
  import { isEnvBrowser } from "../../../utils/misc";
  import {
    Page,
    Navbar,
    Block,
    List,
    ListItem,
    Preloader,
    Button,
    Dialog,
    DialogButton,
    Tabbar,
    ToolbarPane,
    TabbarLink,
  } from "konsta/svelte";
  import GuildTab from "./GuildTab.svelte";

  interface ActiveEvent {
    eventLabel: string;
    subtitleLabel?: string | null;
    phaseLabel?: string | null;
    noteLabel?: string | null;
    cancelLabel?: string | null;
    cancelHint?: string | null;
    cancelConfirmTitle?: string | null;
    cancelConfirmAction?: string | null;
    timer?: {
      remainingSeconds: number;
      label: string;
      danger?: boolean;
    } | null;
    progress?: {
      current: number;
      total: number;
      unit?: string;
    } | null;
  }

  interface EventProvider {
    resource: string;
    label: string;
  }

  interface CrewMember {
    id: number;
    name: string;
    number: string | null;
    avatar?: string | null;
    isLeader: boolean;
    vehicleLabel?: string | null;
    roleLabel?: string | null;
    status: "active" | "sold" | "failed" | null;
  }

  interface CrewInvite {
    leaderName: string;
    label?: string;
  }

  interface CrewStatus {
    inCrew: boolean;
    isLeader?: boolean;
    active?: boolean;
    label?: string;
    memberCount?: number;
    maxCrewSize?: number;
    members?: CrewMember[];
    sellLabel?: string | null;
    invite?: CrewInvite | null;
  }

  interface NearbyPlayer {
    id: number;
    name: string;
    number: string | null;
  }

  interface GuildOnlineMember {
    id: number;
    name: string;
    number: string | null;
    rank?: string;
  }

  // 連絡先アプリに登録済みなら、そちらの名前/アバターを優先して表示する
  function resolveContact(number: string | null) {
    if (!number) return null;
    return $contactsState.find((c) => c.number === number) ?? null;
  }

  const POLL_MS = 5000;

  let activeTab: "event" | "crew" | "guild" = $state("event");

  let crew: CrewStatus | null = $state(null);
  let heist: ActiveEvent | null = $state(null);
  let eventProviders: EventProvider[] = $state([]);
  let selectedProvider: string | null = $state(null);
  let loading = $state(true);
  let busy = $state(false);
  let confirmOpen = $state(false);
  let abandonError = $state("");
  let myCitizenId: string | null = $state(null);

  let invitingOpen = $state(false);
  let guildMembersOnline: GuildOnlineMember[] = $state([]);
  let nearbyPlayers: NearbyPlayer[] = $state([]);
  let nearbyLoading = $state(false);
  let invitedIds: Set<number> = $state(new Set());
  let invitingAll = $state(false);

  const filteredNearbyPlayers = $derived(
    nearbyPlayers.filter((np) => !guildMembersOnline.some((gm) => gm.id === np.id))
  );

  const tabTitle = $derived(
    activeTab === "event" ? "イベント" : activeTab === "crew" ? "クルー" : "ギルド"
  );

  const statusLabel: Record<string, string> = {
    active: "逃走中",
    sold: "売却済み",
    failed: "失敗",
  };

  const statusDotClass: Record<string, string> = {
    active: "bg-orange-500",
    sold: "bg-green-500",
    failed: "bg-red-500",
  };

  function providerPayload() {
    return selectedProvider ? { provider: selectedProvider } : {};
  }

  async function loadProviders() {
    try {
      const res = await fetchNui<EventProvider[]>("getEventProviders");
      eventProviders = Array.isArray(res) ? res : [];
      if (eventProviders.length === 1) {
        selectedProvider = eventProviders[0].resource;
      }
    } catch (err) {
      console.error("Failed to fetch event providers:", err);
      eventProviders = [];
    }
  }

  async function loadAll() {
    try {
      const [crewRes, heistRes, cidRes] = await Promise.all([
        fetchNui<CrewStatus>("getCrewStatus", providerPayload()),
        fetchNui<ActiveEvent | null>("getActiveEvent", providerPayload()),
        fetchNui<string | null>("estateGetMyCitizenId").catch(() => null),
      ]);
      crew = crewRes;
      heist = heistRes ?? null;
      if (cidRes) myCitizenId = cidRes;
    } catch (err) {
      console.error("Failed to fetch event status:", err);
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadProviders();

    if (isEnvBrowser() && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("eventState")) {
      const q = new URLSearchParams(window.location.search);
      const tabParam = q.get("eventTab");
      if (tabParam === "crew" || tabParam === "guild" || tabParam === "event") {
        activeTab = tabParam;
      }
      const stateParam = q.get("eventState");
      if (stateParam === "leader_active") {
        crew = {
          inCrew: true,
          isLeader: true,
          active: true,
          label: "パシフィック銀行強盗",
          memberCount: 4,
          maxCrewSize: 6,
          members: [
            { id: 1, name: "デモユーザー", number: "555-0100", isLeader: true, status: "active", roleLabel: "クラッカー" },
            { id: 2, name: "ピヨ三郎", number: "555-0101", isLeader: false, status: "active", roleLabel: "サーマル担当" },
            { id: 3, name: "ピヨ四郎", number: "555-0102", isLeader: false, status: "active", roleLabel: "逃走ドライバー" },
            { id: 4, name: "ピヨ五郎", number: "555-0103", isLeader: false, status: "active", roleLabel: "見張り" }
          ]
        };
        heist = {
          eventLabel: "銀行強盗",
          subtitleLabel: "パシフィック銀行",
          phaseLabel: "金庫解錠中",
          noteLabel: "警報作動まであとわずか",
          timer: { remainingSeconds: 120, label: "金庫室タイマー", danger: false },
          progress: { current: 3, total: 5, unit: "箇所" }
        };
      } else if (stateParam === "member_active") {
        crew = {
          inCrew: true,
          isLeader: false,
          active: true,
          label: "パシフィック銀行強盗",
          memberCount: 2,
          maxCrewSize: 6,
          members: [
            { id: 1, name: "山田 太郎", number: "555-0100", isLeader: true, status: "active", roleLabel: "クラッカー" },
            { id: 2, name: "デモユーザー", number: "555-0101", isLeader: false, status: "active", roleLabel: "逃走ドライバー" }
          ]
        };
        heist = {
          eventLabel: "銀行強盗",
          subtitleLabel: "パシフィック銀行",
          phaseLabel: "金庫解錠中",
          timer: { remainingSeconds: 120, label: "金庫室タイマー", danger: false }
        };
      } else if (stateParam === "abandon_confirm") {
        crew = {
          inCrew: true,
          isLeader: true,
          active: true,
          label: "パシフィック銀行強盗",
          memberCount: 2,
          maxCrewSize: 6,
          members: [
            { id: 1, name: "デモユーザー", number: "555-0100", isLeader: true, status: "active" }
          ]
        };
        heist = {
          eventLabel: "銀行強盗",
          subtitleLabel: "パシフィック銀行"
        };
        confirmOpen = true;
      } else if (stateParam === "inviting") {
        activeTab = "crew";
        invitingOpen = true;
        guildMembersOnline = [
          { id: 10, name: "ギルドメンバーA", number: "555-0201", rank: "幹部" },
          { id: 11, name: "ギルドメンバーB", number: "555-0202", rank: "メンバー" }
        ];
        nearbyPlayers = [
          { id: 10, name: "ギルドメンバーA", number: "555-0201" },
          { id: 20, name: "近くのプレイヤーX", number: "555-0301" },
          { id: 21, name: "近くのプレイヤーY", number: "555-0302" }
        ];
      } else if (stateParam === "inviting_guild_only") {
        activeTab = "crew";
        invitingOpen = true;
        guildMembersOnline = [
          { id: 10, name: "ギルドメンバーA", number: "555-0201", rank: "幹部" }
        ];
        nearbyPlayers = [];
      } else if (stateParam === "inviting_nearby_only") {
        activeTab = "crew";
        invitingOpen = true;
        guildMembersOnline = [];
        nearbyPlayers = [
          { id: 20, name: "近くのプレイヤーX", number: "555-0301" }
        ];
      } else if (stateParam === "inviting_empty") {
        activeTab = "crew";
        invitingOpen = true;
        guildMembersOnline = [];
        nearbyPlayers = [];
      }
      loading = false;
    } else {
      if (isEnvBrowser() && typeof window !== "undefined") {
        const q = new URLSearchParams(window.location.search);
        const tabParam = q.get("eventTab");
        if (tabParam === "crew" || tabParam === "guild" || tabParam === "event") {
          activeTab = tabParam;
        }
      }
      loadAll();
    }

    const timer = setInterval(() => {
      if (isEnvBrowser() && typeof window !== "undefined" && new URLSearchParams(window.location.search).has("eventState")) {
        return;
      }
      loadAll();
    }, POLL_MS);
    return () => clearInterval(timer);
  });

  async function openInviteSheet() {
    invitingOpen = true;
    invitedIds = new Set();
    nearbyLoading = true;
    try {
      const [guildRes, nearbyRes] = await Promise.all([
        fetchNui<GuildOnlineMember[]>("getGuildMembersOnline", {}).catch(() => []),
        fetchNui<NearbyPlayer[]>("getNearbyPlayers", providerPayload()).catch(() => []),
      ]);
      guildMembersOnline = Array.isArray(guildRes) ? guildRes : [];
      nearbyPlayers = Array.isArray(nearbyRes) ? nearbyRes : [];
    } catch (err) {
      console.error("Failed to fetch invite candidates:", err);
      guildMembersOnline = [];
      nearbyPlayers = [];
    } finally {
      nearbyLoading = false;
    }
  }

  // 招待後もシートは閉じず、招待済みのプレイヤーだけボタンを「招待済み」に切り替えて
  // 続けて他のプレイヤーも招待できるようにする
  async function invite(targetId: number) {
    busy = true;
    try {
      const res = await fetchNui<{ success: boolean; message?: string } | null>(
        "inviteCrewMember",
        { targetId, ...providerPayload() },
      );
      if (res?.success) {
        invitedIds = new Set(invitedIds).add(targetId);
      }
    } catch (err) {
      console.error("Failed to invite player:", err);
    } finally {
      busy = false;
      loadAll();
    }
  }

  // 近くの未招待プレイヤー全員へ、順番に招待を送信する（ギルド段落は含めない）
  async function inviteAll() {
    invitingAll = true;
    try {
      for (const p of filteredNearbyPlayers) {
        if (invitedIds.has(p.id)) continue;
        await invite(p.id);
      }
    } finally {
      invitingAll = false;
    }
  }

  async function respondInvite(accept: boolean) {
    busy = true;
    try {
      await fetchNui("respondCrewInvite", { accept, ...providerPayload() });
    } catch (err) {
      console.error("Failed to respond to invite:", err);
    } finally {
      busy = false;
      loadAll();
    }
  }

  async function createCrewAndInvite() {
    busy = true;
    try {
      const res = await fetchNui<{ success?: boolean } | boolean>("createCrew", {});
      const ok = typeof res === "boolean" ? res : (res?.success ?? true);
      if (ok) {
        await loadAll();
        await openInviteSheet();
      }
    } catch (err) {
      console.error("Failed to create crew:", err);
    } finally {
      busy = false;
    }
  }

  async function leaveCrew() {
    busy = true;
    try {
      await fetchNui("leaveCrew", providerPayload());
    } catch (err) {
      console.error("Failed to leave crew:", err);
    } finally {
      busy = false;
      loadAll();
    }
  }

  async function handleAbandon() {
    confirmOpen = false;
    busy = true;
    abandonError = "";
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("abandonRun", {});
      if (res?.success) {
        heist = null;
        if (crew) {
          crew.active = false;
        }
        await loadAll();
      } else {
        if (res?.message) {
          abandonError = res.message;
        }
      }
    } catch (err) {
      console.error("Failed to abandon run:", err);
    } finally {
      busy = false;
    }
  }
</script>

<!-- クルーメンバーのアバター（連絡先アプリ登録 or 相手のスマホ設定アバター。リーダーはスターバッジ） -->
{#snippet memberAvatar(m: CrewMember)}
  {@const contact = resolveContact(m.number)}
  {@const displayName = contact?.name || m.name}
  {@const avatarUrl = contact?.avatar || m.avatar || null}
  <div
    class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 relative overflow-hidden {m.isLeader
      ? 'bg-orange-500 text-white'
      : 'bg-orange-500/10 text-orange-500 dark:text-orange-400'}"
  >
    {#if avatarUrl}
      <img
        src={avatarUrl}
        alt={displayName}
        class="w-full h-full object-cover"
        onerror={(e) => {
          const img = e.currentTarget as HTMLImageElement;
          img.style.display = "none";
        }}
      />
    {:else}
      <span>{displayName.charAt(0).toUpperCase()}</span>
    {/if}
    {#if m.isLeader}
      <div
        class="absolute -top-1 -right-1 w-4.5 h-4.5 bg-yellow-400 rounded-full flex items-center justify-center border-2 border-white dark:border-[#1C1C1E]"
      >
        <ion-icon name="star" style="font-size: 9px;" class="text-white"></ion-icon>
      </div>
    {/if}
  </div>
{/snippet}

<!-- クルーメンバー名（連絡先アプリの登録名を優先） + リーダーバッジ -->
{#snippet memberTitle(m: CrewMember)}
  {@const contact = resolveContact(m.number)}
  <div class="flex items-center gap-1.5">
    <span class="font-medium">{contact?.name || m.name}</span>
    {#if m.isLeader}
      <span
        class="text-[10px] font-bold px-1.5 py-0.5 rounded bg-yellow-400/20 text-yellow-600 dark:text-yellow-400"
        >リーダー</span
      >
    {/if}
  </div>
{/snippet}

<!-- fixed 要素(Tabbar等)の containing block を、スマホの実際の表示可能領域(画面領域と同サイズ)に
     限定するラッパー。transform を持たせることで子孫の position:fixed はこの要素基準で配置される
     ようになり、ベゼル込みの携帯グラフィック全体まで配置がはみ出したり、影がベゼル部分まで透けて
     見える問題を防ぐ。※ position:absolute だと「見た目の画面下端」ではなく祖先のスクロール可能
     領域の下端にアンカーされてしまい、コンテンツが長いタブでTabbarがスクロールされてしまうため、
     必ず fixed を使うこと。 -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
>
  <Navbar title={tabTitle} class="pt-12 sticky pb-2" />

  {#if loading}
    <div
      class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20"
    >
      <Preloader />
      <p class="mt-3 text-sm">状況を確認中...</p>
    </div>
  {:else}
    <div class="flex-1 overflow-y-auto no-scrollbar pb-28">
      {#if activeTab === "event"}
        <!-- イベントタブ: 進行中の強盗状況（自分の担当車両 + クルー全体の状況） -->
        {#if crew?.active}
          {#if heist}
            <Block class="mt-0">
              <div
                class="bg-gradient-to-br from-amber-600 to-orange-700 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden"
              >
                <div class="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
                  <ion-icon
                    name="flash"
                    style="font-size: 150px;"
                  ></ion-icon>
                </div>
                <div class="relative z-10 space-y-2">
                  <span class="text-xs font-bold uppercase tracking-widest text-orange-100"
                    >{heist.eventLabel}</span
                  >
                  <h2 class="text-2xl font-black tracking-tight">
                    {heist.subtitleLabel || heist.eventLabel}
                  </h2>
                  {#if heist.phaseLabel}
                    <p class="text-sm font-semibold text-orange-50">{heist.phaseLabel}</p>
                  {/if}
                  {#if heist.noteLabel}
                    <p class="text-xs text-orange-100/90">{heist.noteLabel}</p>
                  {/if}
                  {#if heist.timer}
                    <p
                      class="text-sm font-bold {heist.timer.danger
                        ? 'text-red-200'
                        : 'text-orange-50'}"
                    >
                      {heist.timer.label}: {heist.timer.remainingSeconds}秒
                    </p>
                  {/if}
                  {#if heist.progress}
                    <p class="text-xs text-orange-100/90">
                      {heist.progress.current} / {heist.progress.total}{heist.progress.unit ?? ""}
                    </p>
                  {/if}
                </div>
              </div>
            </Block>
          {:else}
            <!-- heistがnullでもクルー自体はactiveなことがある（サーバー側の進行データが
                 見つからない状態。開発中のリソース再起動などで起こりうる）。この場合も
                 放棄ボタンは必ず出す。出さないとプレイヤーがこの画面から抜け出せなくなる。 -->
            <Block strong inset class="text-center my-4 p-6">
              <p class="text-sm text-gray-600 dark:text-gray-400">
                担当分の状況を取得できませんでした。既に売却済み・失敗しているか、進行データが失われています。
              </p>
            </Block>
          {/if}
          {#if crew.isLeader}
            <Block class="mt-2">
              <Button
                rounded
                class="bg-red-600 hover:bg-red-500 text-white font-bold"
                disabled={busy}
                onclick={() => (confirmOpen = true)}
              >
                イベントを放棄する
              </Button>
            </Block>
          {/if}
          {#if abandonError}
            <Block strong inset class="text-center my-2 p-3">
              <p class="text-sm text-red-500">{abandonError}</p>
            </Block>
          {/if}

          {#if crew.members}
            <Block class="mt-4 mb-1">
              <span class="text-xs font-bold uppercase tracking-widest text-gray-500 dark:text-gray-400"
                >クルー状況</span
              >
            </Block>
            <List strong inset class="my-2">
              {#each crew.members as m, i (m.id + '-' + i)}
                <ListItem subtitle={m.vehicleLabel || m.roleLabel || "未割り当て"}>
                  {#snippet media()}{@render memberAvatar(m)}{/snippet}
                  {#snippet title()}{@render memberTitle(m)}{/snippet}
                  {#snippet after()}
                    <div class="flex items-center gap-1.5">
                      <span
                        class="w-2 h-2 rounded-full {m.status
                          ? statusDotClass[m.status]
                          : 'bg-gray-300 dark:bg-gray-600'}"
                      ></span>
                      <span class="text-[13px] text-gray-500 dark:text-gray-400">
                        {m.status ? statusLabel[m.status] : "-"}
                      </span>
                    </div>
                  {/snippet}
                </ListItem>
              {/each}
            </List>
          {/if}
        {:else}
          <Block
            strong
            inset
            class="relative text-center my-6 flex flex-col items-center justify-center p-6"
          >
            <ion-icon
              name="alert-circle-outline"
              style="font-size: 48px;"
              class="text-gray-400"
            ></ion-icon>
            <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
              進行中のイベントはありません
            </p>
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-500">
              「クルー」タブから編成・強盗の準備ができます。
            </p>
          </Block>
        {/if}
      {:else if activeTab === "crew"}
        <!-- クルータブ: 編成・招待・現在の参加状況 -->
        {#if invitingOpen}
          {#if nearbyLoading}
            <div class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-10">
              <Preloader />
            </div>
          {:else if guildMembersOnline.length === 0 && filteredNearbyPlayers.length === 0}
            <Block strong inset class="text-center my-4 p-6">
              <p class="text-sm text-gray-600 dark:text-gray-400">近くに招待できる人がいません</p>
            </Block>
          {:else}
            {#if guildMembersOnline.length > 0}
              <Block class="mt-4 mb-1">
                <span class="text-xs font-bold text-gray-500 dark:text-gray-400">ギルドの仲間</span>
              </Block>
              <List strong inset class="my-2">
                {#each guildMembersOnline as gm (gm.id)}
                  {@const contact = resolveContact(gm.number)}
                  {@const displayName = contact?.name || gm.name}
                  {@const invited = invitedIds.has(gm.id)}
                  <ListItem title={displayName}>
                    {#snippet media()}
                      <div
                        class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden bg-indigo-500/10 text-indigo-500 dark:text-indigo-400"
                      >
                        {#if contact?.avatar}
                          <img src={contact.avatar} alt={displayName} class="w-full h-full object-cover" />
                        {:else}
                          <span>{displayName.charAt(0).toUpperCase()}</span>
                        {/if}
                      </div>
                    {/snippet}
                    {#snippet after()}
                      {#if invited}
                        <Button inline rounded small disabled class="opacity-50">
                          招待済み
                        </Button>
                      {:else}
                        <Button inline rounded small disabled={busy || invitingAll} onclick={() => invite(gm.id)}>
                          招待
                        </Button>
                      {/if}
                    {/snippet}
                  </ListItem>
                {/each}
              </List>
            {/if}

            {#if filteredNearbyPlayers.length > 0}
              <Block class="mt-4 mb-1">
                <span class="text-xs font-bold text-gray-500 dark:text-gray-400">近くのプレイヤー</span>
              </Block>
              {#if filteredNearbyPlayers.some((p) => !invitedIds.has(p.id))}
                <Block class="mt-2 mb-0">
                  <Button
                    rounded
                    disabled={busy || invitingAll}
                    onclick={inviteAll}
                  >
                    {invitingAll ? "招待中..." : "近くの全員を招待"}
                  </Button>
                </Block>
              {/if}
              <List strong inset class="my-2">
                {#each filteredNearbyPlayers as p (p.id)}
                  {@const contact = resolveContact(p.number)}
                  {@const displayName = contact?.name || p.name}
                  {@const invited = invitedIds.has(p.id)}
                  <ListItem title={displayName}>
                    {#snippet media()}
                      <div
                        class="w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden bg-orange-500/10 text-orange-500 dark:text-orange-400"
                      >
                        {#if contact?.avatar}
                          <img src={contact.avatar} alt={displayName} class="w-full h-full object-cover" />
                        {:else}
                          <span>{displayName.charAt(0).toUpperCase()}</span>
                        {/if}
                      </div>
                    {/snippet}
                    {#snippet after()}
                      {#if invited}
                        <Button inline rounded small disabled class="opacity-50">
                          招待済み
                        </Button>
                      {:else}
                        <Button inline rounded small disabled={busy || invitingAll} onclick={() => invite(p.id)}>
                          招待
                        </Button>
                      {/if}
                    {/snippet}
                  </ListItem>
                {/each}
              </List>
            {/if}
          {/if}
          <Block class="mt-2">
            <Button rounded outline onclick={() => (invitingOpen = false)}>
              戻る
            </Button>
          </Block>
        {:else if crew?.invite}
          <!-- クルー招待の受信 -->
          <Block class="mt-0">
            <div
              class="bg-gradient-to-br from-amber-600 to-orange-700 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden"
            >
              <div class="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
                <ion-icon name="people" style="font-size: 150px;"></ion-icon>
              </div>
              <div class="relative z-10 space-y-2">
                <span class="text-xs font-bold tracking-widest text-orange-100">クルー招待</span>
                <h2 class="text-xl font-black tracking-tight">
                  {crew.invite.leaderName} からクルー招待
                </h2>
                <p class="text-xs text-orange-100/90">
                  {crew.invite.label ? crew.invite.label + "の" : ""}クルーに参加しませんか？
                </p>
              </div>
            </div>
          </Block>
          <Block class="mt-2 flex gap-2">
            <Button rounded disabled={busy} onclick={() => respondInvite(true)} class="flex-1">
              参加する
            </Button>
            <Button rounded outline disabled={busy} onclick={() => respondInvite(false)} class="flex-1">
              辞退する
            </Button>
          </Block>
        {:else if crew?.inCrew}
          <!-- クルー編成済み -->
          <Block class="mt-0">
            <div class="bg-gradient-to-br from-sky-600 to-indigo-700 rounded-3xl p-5 text-white shadow-lg">
              <span class="text-xs font-bold tracking-widest text-sky-100">クルー</span>
              <h2 class="text-xl font-black tracking-tight mt-1">
                {crew.memberCount} / {crew.maxCrewSize} 人
              </h2>
              <p class="text-xs text-sky-100/90 mt-1">
                {#if crew.active}
                  {crew.label ?? "イベント"}が進行中です。状況は「イベント」タブで確認できます。
                {:else if crew.isLeader}
                  <!-- クルーがまだイベントに紐づいていない場合は、開始場所を特定できないので汎用文言にする -->
                  {#if crew.label}
                    準備が整ったら、解析所で{crew.label}を開始してください。
                  {:else}
                    準備が整ったら、現地でイベントを開始してください。
                  {/if}
                {:else if crew.label}
                  リーダーが解析所で{crew.label}を開始するのを待ちましょう。
                {:else}
                  リーダーがイベントを開始するのを待ちましょう。
                {/if}
              </p>
            </div>
          </Block>

          <List strong inset class="my-2">
            {#each crew.members ?? [] as m, i (m.id + '-' + i)}
              <ListItem>
                {#snippet media()}{@render memberAvatar(m)}{/snippet}
                {#snippet title()}{@render memberTitle(m)}{/snippet}
              </ListItem>
            {/each}
          </List>

          {#if !crew.active}
            <Block class="mt-2 space-y-2">
              {#if crew.isLeader && (crew.memberCount ?? 0) < (crew.maxCrewSize ?? 6)}
                <Button
                  rounded
                  class="bg-orange-600 hover:bg-orange-500 text-white font-bold"
                  disabled={busy}
                  onclick={openInviteSheet}
                >
                  メンバーを招待する
                </Button>
              {/if}
              <Button rounded outline class="text-red-500" disabled={busy} onclick={leaveCrew}>
                {crew.isLeader ? "クルーを解散する" : "クルーを離脱する"}
              </Button>
            </Block>
          {/if}
        {:else}
          <!-- クルー未編成 -->
          <Block
            strong
            inset
            class="relative text-center my-6 flex flex-col items-center justify-center p-6"
          >
            <ion-icon name="people-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
            <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
              クルーは編成されていません
            </p>
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-500">
              近くのプレイヤーを誘ってクルーを組みましょう。一人で始めることもできます。
            </p>
          </Block>
          <!--
            クルー編成はイベント種別に依存しないため、ここでイベントを選ばせない。
            どのイベントをやるかは現地（解析所など）で開始した時点で決まり、
            サーバー側でそのイベントにクルーが束縛される。
          -->
          <Block class="mt-2">
            <Button rounded disabled={busy} onclick={createCrewAndInvite}>
              クルーを作る
            </Button>
          </Block>
          {#if eventProviders.length > 0}
            <Block class="mt-1">
              <p class="text-xs text-gray-500 dark:text-gray-500 text-center">
                編成後、{eventProviders.map((p) => p.label).join(" / ")}
                の現地で開始できます。
              </p>
            </Block>
          {/if}
        {/if}
      {:else if activeTab === "guild"}
        <!-- ギルドタブ: ギルド管理画面（物件アプリから移設） -->
        <GuildTab {myCitizenId} onchange={loadAll} />
      {/if}
    </div>
  {/if}

  <!-- iOS風のタブバー -->
  <Tabbar labels class="left-3 right-3 bottom-3 fixed w-auto! " bgClass="hidden" innerClass="h-16!">
    <ToolbarPane>
      <TabbarLink
        active={activeTab === "event"}
        onclick={() => (activeTab = "event")}
        label="イベント"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "event" ? "flash" : "flash-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
      <TabbarLink
        active={activeTab === "crew"}
        onclick={() => (activeTab = "crew")}
        label="クルー"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "crew" ? "people" : "people-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
      <TabbarLink
        active={activeTab === "guild"}
        onclick={() => (activeTab = "guild")}
        label="ギルド"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "guild" ? "shield" : "shield-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
    </ToolbarPane>
  </Tabbar>
</Page>
</div>

<!--
  konsta 5.2.0 の Dialog は title を文字列で渡すと printText() を呼ぶが、そのインポートが
  コンポーネント側で漏れておりランタイムエラーになる。title をスニペットで渡すと
  {@render title?.()} 経由になりこの不具合を回避できるため、あえてスニペットで渡す。
-->
<Dialog opened={confirmOpen} onBackdropClick={() => (confirmOpen = false)}>
  {#snippet title()}イベントを放棄しますか？{/snippet}
  クルーは解散されません。
  {#snippet buttons()}
    <DialogButton onClick={() => (confirmOpen = false)}>やめる</DialogButton>
    <DialogButton class="text-red-500 font-bold" onClick={handleAbandon}>放棄する</DialogButton>
  {/snippet}
</Dialog>
