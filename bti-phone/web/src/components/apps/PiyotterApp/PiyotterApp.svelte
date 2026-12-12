<script lang="ts">
  import { onMount, onDestroy } from "svelte";
  import { fly } from "svelte/transition";
  import { fetchNui } from "../../../utils/fetchNui";
  import { statusBarHidden } from "../../../store/statusBar";
  import { Page, Navbar, Tabbar, TabbarLink, ToolbarPane, Fab, Searchbar } from "konsta/svelte";
  import HomeFeed from "./HomeFeed.svelte";
  import SearchView from "./SearchView.svelte";
  import NotificationsView from "./NotificationsView.svelte";
  import DMView from "./DMView.svelte";
  import ProfileView from "./ProfileView.svelte";
  import TweetDetail from "./TweetDetail.svelte";
  import ComposeTweet from "./ComposeTweet.svelte";
  import EditProfileView from "./EditProfileView.svelte";
  import AccountSetupView from "./AccountSetupView.svelte";
  import DmChatView from "./DmChatView.svelte";
  import type { PiyotterDmConversation, PiyotterProfile, ProfileTarget, Tweet, TweetActivity } from "./types";

  type Tab = "home" | "search" | "notifications" | "dm" | "account";

  let activeTab = $state<Tab>("home");
  // 詳細画面とポップアップ表示の返信作成は独立して開閉できる（詳細画面の上に返信作成をポップアップ表示するため）
  let detailTweetId: number | null = $state(null);
  let composeOpen = $state(false);
  let editProfileOpen = $state(false);
  let composeReplyTarget: Tweet | null = $state(null);
  let composeQuoteTarget: Tweet | null = $state(null);
  let composePrefillContent = $state("");
  // プロフィール画面のDMボタンから開始した会話。detailTweetIdと同様にタブUIより上位で表示を差し替える
  let dmActiveConversation = $state<PiyotterDmConversation | null>(null);
  let profileTarget = $state<ProfileTarget | null>(null);
  let searchSeed: { query: string } | null = $state(null);
  let searchKeyword = $state("");
  let feedRefreshKey = $state(0);
  let hasUnreadActivity = $state(false);
  // タブのバッジに出す未読件数。点だけだと何件あるか分からないので数字にする
  let notificationBadge = $state(0);
  let dmBadge = $state(0);
  let viewingImageUrl: string | null = $state(null);

  // アカウント(ぴよったープロフィール)の有無。null判定が終わるまでスピナーを出し、
  // 未作成ならアカウント作成画面を表示してアプリ本体には入れない
  let accountChecked = $state(false);
  let myProfile = $state<PiyotterProfile | null>(null);

  async function checkAccount() {
    try {
      myProfile = (await fetchNui<PiyotterProfile | null>("getPiyotterProfile")) || null;
    } catch (e) {
      console.error("Failed to check piyotter account:", e);
    } finally {
      accountChecked = true;
    }
  }

  function handleAccountCreated(profile: PiyotterProfile) {
    myProfile = profile;
    feedRefreshKey += 1;
  }

  // 画像の全画面表示中はステータスバーを隠す
  $effect(() => {
    statusBarHidden.set(!!viewingImageUrl);
  });
  onDestroy(() => statusBarHidden.set(false));

  const tabTitles: Record<Tab, string> = {
    home: "ホーム",
    search: "検索",
    notifications: "通知",
    dm: "DM",
    account: "アカウント",
  };
  // アカウントタブでは本家Xと同じく「表示名＋n件のポスト」をNavbarに出す。
  // 自分のプロフィールでも名前を出したいので profileTarget の有無では分けない
  let accountProfile = $state<PiyotterProfile | null>(null);
  let tabTitle = $derived(
    activeTab === "account"
      ? (accountProfile?.username ?? profileTarget?.name ?? tabTitles.account)
      : tabTitles[activeTab],
  );
  let tabSubtitle = $derived(
    activeTab === "account" && accountProfile
      ? `${accountProfile.postCount} 件のポスト`
      : undefined,
  );

  async function checkUnread() {
    try {
      const res = await fetchNui<TweetActivity[]>("getTweetActivities");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるため、
      // 通知が0件のときはArray.isArrayで確実に配列化する
      const activities = Array.isArray(res) ? res : [];
      hasUnreadActivity = activities.some((a) => !a.isRead);
    } catch (e) {
      console.error("Failed to check unread activities:", e);
    }
    await refreshBadges();
  }

  /** 通知とDMの未読件数。1往復でまとめて取る */
  async function refreshBadges() {
    try {
      const b = await fetchNui<{ notifications: number; dm: number }>("getPiyotterBadges");
      notificationBadge = b?.notifications ?? 0;
      dmBadge = b?.dm ?? 0;
    } catch (e) {
      console.error("Failed to load piyotter badges:", e);
    }
  }

  // タブを切り替えるたびに取り直す。
  // 既読化はタブを開いた側で行われるので、切り替え時に更新しないと数字が残る
  $effect(() => {
    activeTab;
    refreshBadges();
  });

  onMount(() => {
    checkAccount();
    checkUnread();
  });

  function switchTab(tab: Tab) {
    activeTab = tab;
    if (tab !== "account") profileTarget = null;
  }

  function openDetail(tweetId: number) {
    detailTweetId = tweetId;
  }

  function closeDetail() {
    detailTweetId = null;
  }

  function openCompose(replyTarget: Tweet | null, prefillContent = "", quoteTarget: Tweet | null = null) {
    composeReplyTarget = replyTarget;
    composeQuoteTarget = quoteTarget;
    composePrefillContent = prefillContent;
    composeOpen = true;
  }

  function closeCompose() {
    composeOpen = false;
    composeReplyTarget = null;
    composeQuoteTarget = null;
    composePrefillContent = "";
  }

  // プロフィール画面のDMボタンから呼ばれる。会話を開始/取得してDM画面へ遷移する
  async function openDmWithCitizenid(citizenid: string): Promise<boolean> {
    try {
      const res = await fetchNui<{ success: boolean; result?: PiyotterDmConversation | string }>(
        "startPiyotterDm",
        { citizenid },
      );
      if (res.success && typeof res.result === "object") {
        dmActiveConversation = res.result;
        activeTab = "dm";
        return true;
      }
      console.error("Failed to start piyotter dm:", res.result);
      return false;
    } catch (e) {
      console.error("Failed to start piyotter dm:", e);
      return false;
    }
  }

  function openEditProfile() {
    editProfileOpen = true;
  }

  function closeEditProfile() {
    editProfileOpen = false;
  }

  function handleProfileSaved() {
    closeEditProfile();
    feedRefreshKey += 1;
  }

  function openProfile(target: ProfileTarget) {
    profileTarget = target;
    activeTab = "account";
    // detailTweetIdが残っているとテンプレートの優先順位でTweetDetailが表示され続けてしまう
    // (戻るボタンを押すまでアカウント画面に切り替わらない不具合を防ぐ)
    detailTweetId = null;
  }

  function goToHashtagSearch(tag: string) {
    searchSeed = { query: `#${tag}` };
    activeTab = "search";
  }

  function handlePosted() {
    closeCompose();
    feedRefreshKey += 1;
  }

  function handleNotificationsRead() {
    hasUnreadActivity = false;
    notificationBadge = 0;
  }

  function openImage(url: string) {
    viewingImageUrl = url;
  }

  function closeImage() {
    viewingImageUrl = null;
  }
</script>

<!-- fixed 要素(Tabbar/Fab/ライトボックス等)の containing block を、スマホの実際の表示可能領域
     (screen div と同じ 402x874・角丸48pxの矩形)に限定するラッパー。transform を持たせることで
     子孫の position:fixed はこの要素基準で配置されるようになり、ベゼル込みの携帯グラフィック全体
     (454x918・四角形)まで配置がはみ出したり、影がベゼル部分まで透けて見える問題を防ぐ。
     ※ position:absolute だと「見た目の画面の下端」ではなく「祖先のスクロール可能領域全体の下端」に
     アンカーされてしまい、コンテンツが長いタブでTabbarがコンテンツと一緒にスクロールされてしまう
     (WalletApp/CryptoAppで発生)。fixedならスクロールの影響を受けずに常に画面下端に固定できる。 -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<Page class="bg-white dark:bg-black text-gray-900 dark:text-white">
  {#if !accountChecked}
    <div class="h-full flex items-center justify-center">
      <div
        class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
      ></div>
    </div>
  {:else if !myProfile}
    <!-- アカウント未作成: 作成画面のみ表示（タブ・フィードには入れない） -->
    <div class="h-full flex flex-col min-h-0">
      <Navbar title="ぴよったー" class="pt-12 sticky pb-2" />
      <AccountSetupView onCreated={handleAccountCreated} />
    </div>
  {:else if dmActiveConversation}
    <!-- プロフィールのDMボタンから開始した会話。detailTweetIdと同様タブUIより優先して表示する -->
    <DmChatView
      conversation={dmActiveConversation}
      onBack={() => (dmActiveConversation = null)}
    />
  {:else if detailTweetId !== null}
    <TweetDetail
      tweetId={detailTweetId}
      refreshKey={feedRefreshKey}
      onBack={closeDetail}
      onOpenDetail={openDetail}
      onOpenProfile={openProfile}
      onOpenReplyCompose={(tweet) => openCompose(tweet)}
      onOpenQuoteCompose={(tweet) => openCompose(null, "", tweet)}
      onHashtagClick={goToHashtagSearch}
      onOpenImage={openImage}
    />
  {:else}
    <div class="h-full flex flex-col min-h-0">
      {#snippet searchSubnavbar()}
        <Searchbar
          placeholder="ツイートやハッシュタグを検索"
          bind:value={searchKeyword}
          onClear={() => (searchKeyword = "")}
          disableButton={false}
          class="w-full"
        />
      {/snippet}
      <Navbar
        title={tabTitle}
        subtitle={tabSubtitle}
        class="pt-12 sticky pb-2"
        subnavbar={activeTab === "search" ? searchSubnavbar : undefined}
      />

      {#if activeTab === "home"}
        <HomeFeed
          refreshKey={feedRefreshKey}
          onOpenDetail={openDetail}
          onOpenProfile={openProfile}
          onHashtagClick={goToHashtagSearch}
          onOpenImage={openImage}
          onOpenReplyCompose={(tweet) => openCompose(tweet)}
          onOpenQuoteCompose={(tweet) => openCompose(null, "", tweet)}
        />
      {:else if activeTab === "search"}
        <SearchView
          bind:keyword={searchKeyword}
          seed={searchSeed}
          onOpenDetail={openDetail}
          onOpenProfile={openProfile}
          onOpenImage={openImage}
          onOpenReplyCompose={(tweet) => openCompose(tweet)}
          onOpenQuoteCompose={(tweet) => openCompose(null, "", tweet)}
        />
      {:else if activeTab === "notifications"}
        <NotificationsView onOpenDetail={openDetail} onRead={handleNotificationsRead} />
      {:else if activeTab === "dm"}
        <DMView onOpenChat={(conv) => (dmActiveConversation = conv)} />
      {:else if activeTab === "account"}
        <ProfileView
          target={profileTarget}
          refreshKey={feedRefreshKey}
          onOpenDetail={openDetail}
          onOpenProfile={openProfile}
          onHashtagClick={goToHashtagSearch}
          onOpenImage={openImage}
          onOpenReplyCompose={(tweet) => openCompose(tweet)}
          onOpenQuoteCompose={(tweet) => openCompose(null, "", tweet)}
          onEditProfile={openEditProfile}
          onOpenDm={openDmWithCitizenid}
          {myProfile}
          onProfileLoaded={(p) => (accountProfile = p)}
        />
      {/if}

      {#if activeTab === "home"}
        <Fab class="right-3 bottom-23 fixed" onClick={() => openCompose(null)}>
          {#snippet icon()}
            <ion-icon name="add-outline" style="font-size: 22px;"></ion-icon>
          {/snippet}
        </Fab>
      {:else if activeTab === "search"}
        <!-- ハッシュタグ検索中は、そのタグを本文の先頭に入れた状態で投稿作成を開く -->
        <Fab
          class="right-3 bottom-23 fixed"
          onClick={() =>
            openCompose(
              null,
              searchKeyword.trim().startsWith("#") ? `${searchKeyword.trim()} ` : "",
            )}
        >
          {#snippet icon()}
            <ion-icon name="add-outline" style="font-size: 22px;"></ion-icon>
          {/snippet}
        </Fab>
      {/if}

      <!-- fixed の包含ブロックはコンポーネント冒頭の transform ラッパー(画面領域と同サイズ)。
           そのため left/right/bottom は「画面領域の内側」からのオフセットで指定する。
           bgClass="hidden": konsta Tabbar は丸ピルの背後に、固定高さの計算式(ラベル有無で48px/64px)を
           持つ半透明グラデーション矩形(c.bg)を常時描画する。この矩形はピルの実際の高さ(h-14!等)と
           無関係なため、下端で背景色が不連続に変わる「影の切れ目」に見えていた。丸ピル自体は自前で
           背景を持たせているため、konsta既定の矩形背景は不要 → hidden で完全に消す。 -->
      <Tabbar class="left-3 right-3 bottom-3 fixed w-auto!" bgClass="hidden" innerClass="h-14!">
        <ToolbarPane>
          <TabbarLink active={activeTab === "home"} onclick={() => switchTab("home")}>
            {#snippet icon()}
              <ion-icon
                name={activeTab === "home" ? "home" : "home-outline"}
                class="text-xl"
              ></ion-icon>
            {/snippet}
          </TabbarLink>
          <TabbarLink active={activeTab === "search"} onclick={() => switchTab("search")}>
            {#snippet icon()}
              <ion-icon
                name={activeTab === "search" ? "search" : "search-outline"}
                class="text-xl"
              ></ion-icon>
            {/snippet}
          </TabbarLink>
          <TabbarLink
            active={activeTab === "notifications"}
            onclick={() => switchTab("notifications")}
          >
            {#snippet icon()}
              <div class="relative">
                <ion-icon
                  name={activeTab === "notifications" ? "notifications" : "notifications-outline"}
                  class="text-xl"
                ></ion-icon>
                {#if notificationBadge > 0}
                  <span
                    class="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center"
                  >
                    {notificationBadge > 99 ? "99+" : notificationBadge}
                  </span>
                {:else if hasUnreadActivity}
                  <!-- 件数は取れていないが未読はある、という取りこぼし用 -->
                  <span class="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-red-500"></span>
                {/if}
              </div>
            {/snippet}
          </TabbarLink>
          <TabbarLink active={activeTab === "dm"} onclick={() => switchTab("dm")}>
            {#snippet icon()}
              <div class="relative">
                <ion-icon
                  name={activeTab === "dm" ? "paper-plane" : "paper-plane-outline"}
                  class="text-xl"
                ></ion-icon>
                {#if dmBadge > 0}
                  <span
                    class="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center"
                  >
                    {dmBadge > 99 ? "99+" : dmBadge}
                  </span>
                {/if}
              </div>
            {/snippet}
          </TabbarLink>
          <TabbarLink active={activeTab === "account"} onclick={() => switchTab("account")}>
            {#snippet icon()}
              <ion-icon
                name={activeTab === "account" ? "person-circle" : "person-circle-outline"}
                class="text-xl"
              ></ion-icon>
            {/snippet}
          </TabbarLink>
        </ToolbarPane>
      </Tabbar>
    </div>
  {/if}

  <!-- 返信作成のポップアップ。詳細画面やフィードの上にオーバーレイ表示することで
       画面遷移ではなくモーダルらしい見た目にする（元の画面はマウントされたまま裏に残る）。 -->
  {#if composeOpen}
    <!-- fly 中は要素が下方向へ 500px ずれる。overflow-hidden が無いと
         その瞬間だけ親がはみ出してスクロールバーが現れることがある -->
    <div
      class="absolute inset-0 z-60 overflow-hidden"
      transition:fly={{ y: 500, duration: 250 }}
    >
      <ComposeTweet
        {myProfile}
        replyTarget={composeReplyTarget}
        quoteTarget={composeQuoteTarget}
        initialContent={composePrefillContent}
        onDone={handlePosted}
        onCancel={closeCompose}
      />
    </div>
  {/if}

  <!-- プロフィール編集のポップアップ。ComposeTweetと同様、アカウント画面の上にオーバーレイ表示する。 -->
  {#if editProfileOpen}
    <!-- fly 中は要素が下方向へ 500px ずれる。overflow-hidden が無いと
         その瞬間だけ親がはみ出してスクロールバーが現れることがある -->
    <div
      class="absolute inset-0 z-60 overflow-hidden"
      transition:fly={{ y: 500, duration: 250 }}
    >
      <EditProfileView onDone={handleProfileSaved} onCancel={closeEditProfile} />
    </div>
  {/if}

  <!-- 画像の最大表示（ライトボックス）。fixed の包含ブロックはコンポーネント冒頭の transform
       ラッパー(画面領域と同サイズ・overflow-hidden)のため、そのまま inset-0 で画面全体を覆える。 -->
  {#if viewingImageUrl}
    <div
      class="fixed inset-0 z-70 bg-black flex items-center justify-center"
      onclick={closeImage}
      role="button"
      tabindex="0"
      onkeydown={(e) => {
        if (e.key === "Enter" || e.key === "Escape") closeImage();
      }}
    >
      <button
        class="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/10 text-white flex items-center justify-center focus:outline-none"
        onclick={closeImage}
        aria-label="閉じる"
      >
        <ion-icon name="close" style="font-size: 20px;"></ion-icon>
      </button>
      <img src={viewingImageUrl} alt="画像" class="max-w-full max-h-full object-contain" />
    </div>
  {/if}
</Page>
</div>
