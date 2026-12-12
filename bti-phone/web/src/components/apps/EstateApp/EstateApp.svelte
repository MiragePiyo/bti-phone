<script lang="ts">
  // 物件アプリ（EstateApp v1・Phase 2〜3）。「探索」＝売出中の物件を見る（買えるのはスマホの
  // 売り場のリッチマン・ふれいるだけ）、「所有」＝自分のギルドが所有している物件の管理、の2タブ構成。
  // 豪邸はギルドの持ち物なので、所有も「自分のもの」も guildId だけで決める。
  // 探索/所有タブは独立したマスタ・ディテール(一覧→詳細)状態を持つ（GarageAppの構成を踏襲）。
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Preloader,
    Block,
    Tabbar,
    TabbarLink,
  } from "konsta/svelte";
  import EstateCard from "./EstateCard.svelte";
  import EstateDetail from "./EstateDetail.svelte";

  let estates: any[] = $state([]);
  let myGuild: any = $state(null);
  let loading = $state(true);
  let errorMsg = $state("");

  let activeTab: "explore" | "owned" = $state("explore");
  let selectedExploreKey: string | null = $state(null);
  let selectedOwnedKey: string | null = $state(null);

  // 探索タブ: まだ誰にも所有されていない物件（guildId が無い。未バインド=準備中もここ）。
  // 未バインドもここに出しておかないと、config追加直後(/mansionbind前)の物件が
  // どのタブにも表示されず「登録したのに見えない」状態になってしまう。
  const exploreEstates = $derived(
    estates.filter((e) => e.guildId == null)
  );

  // 所有タブ: 自分のギルドが所有している物件だけ（所有は guildId だけで決まる）
  const ownedEstates = $derived(
    estates.filter(
      (e) => e.guildId != null && !!myGuild && myGuild.id === e.guildId
    )
  );

  const selectedExploreEstate = $derived(
    estates.find((e) => e.estateKey === selectedExploreKey) ?? null
  );
  const selectedOwnedEstate = $derived(
    estates.find((e) => e.estateKey === selectedOwnedKey) ?? null
  );

  async function loadEstates() {
    loading = true;
    errorMsg = "";
    try {
      const [estatesRes, guildRes] = await Promise.all([
        fetchNui<any>("estateGetAllEstates"),
        fetchNui<any>("guildGetMyGuild"),
      ]);
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるため、
      // ここではestateKeyをオブジェクトキーとする辞書を前提にObject.valuesで配列化する
      const dict = estatesRes && typeof estatesRes === "object" ? estatesRes : {};
      estates = Object.values(dict);
      myGuild = guildRes ?? null;
    } catch (err) {
      console.error("Failed to fetch estates:", err);
      errorMsg = "物件データの取得に失敗しました。";
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadEstates();
  });

  function handleBack() {
    if (activeTab === "explore") {
      selectedExploreKey = null;
    } else {
      selectedOwnedKey = null;
    }
    loadEstates();
  }

  const inDetail = $derived(
    activeTab === "explore"
      ? !!selectedExploreEstate
      : !!selectedOwnedEstate
  );
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
>
  <div class="h-full flex flex-col min-h-0">
    <div class="flex-1 flex flex-col min-h-0">
      {#if activeTab === "explore"}
        {#if selectedExploreEstate}
          <Navbar title={selectedExploreEstate.label} class="pt-12 sticky pb-2">
            {#snippet left()}
              <NavbarBackLink text="戻る" onclick={handleBack} />
            {/snippet}
          </Navbar>
          <EstateDetail
            estate={selectedExploreEstate}
            {myGuild}
            onchange={loadEstates}
          />
        {:else}
          <Navbar title="探索" class="pt-12 sticky pb-2" />
          {#if loading}
            <div
              class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20"
            >
              <Preloader />
              <p class="mt-3 text-sm">物件データを読み込み中...</p>
            </div>
          {:else if errorMsg}
            <Block
              strong
              inset
              class="relative text-center my-6 flex flex-col items-center justify-center p-6"
            >
              <ion-icon
                name="alert-circle-outline"
                style="font-size: 48px;"
                class="text-red-500"
              ></ion-icon>
              <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">{errorMsg}</p>
              <button
                class="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition"
                onclick={loadEstates}
              >
                再試行
              </button>
            </Block>
          {:else if exploreEstates.length === 0}
            <Block
              strong
              inset
              class="relative text-center my-6 flex flex-col items-center justify-center p-6"
            >
              <ion-icon name="search-outline" style="font-size: 48px;" class="text-gray-400"
              ></ion-icon>
              <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
                現在売出中の物件はありません。
              </p>
            </Block>
          {:else}
            <div
              class="px-4 pb-6 flex-1 overflow-y-auto no-scrollbar flex flex-col gap-2.5 mt-1"
            >
              {#each exploreEstates as estate (estate.estateKey)}
                <EstateCard {estate} onclick={() => (selectedExploreKey = estate.estateKey)} />
              {/each}
            </div>
          {/if}
        {/if}
      {:else}
        {#if selectedOwnedEstate}
          <Navbar title={selectedOwnedEstate.label} class="pt-12 sticky pb-2">
            {#snippet left()}
              <NavbarBackLink text="戻る" onclick={handleBack} />
            {/snippet}
          </Navbar>
          <EstateDetail
            estate={selectedOwnedEstate}
            {myGuild}
            onchange={loadEstates}
          />
        {:else}
          <Navbar title="所有" class="pt-12 sticky pb-2" />
          {#if loading}
            <div
              class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20"
            >
              <Preloader />
              <p class="mt-3 text-sm">物件データを読み込み中...</p>
            </div>
          {:else if errorMsg}
            <Block
              strong
              inset
              class="relative text-center my-6 flex flex-col items-center justify-center p-6"
            >
              <ion-icon
                name="alert-circle-outline"
                style="font-size: 48px;"
                class="text-red-500"
              ></ion-icon>
              <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">{errorMsg}</p>
              <button
                class="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition"
                onclick={loadEstates}
              >
                再試行
              </button>
            </Block>
          {:else if ownedEstates.length === 0}
            <Block
              strong
              inset
              class="relative text-center my-6 flex flex-col items-center justify-center p-6"
            >
              <ion-icon name="home-outline" style="font-size: 48px;" class="text-gray-400"
              ></ion-icon>
              <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
                所有している物件がありません。
              </p>
            </Block>
          {:else}
            <div
              class="px-4 pb-6 flex-1 overflow-y-auto no-scrollbar flex flex-col gap-2.5 mt-1"
            >
              {#each ownedEstates as estate (estate.estateKey)}
                <EstateCard {estate} onclick={() => (selectedOwnedKey = estate.estateKey)} />
              {/each}
            </div>
          {/if}
        {/if}
      {/if}
    </div>

    {#if !inDetail}
      <Tabbar
        labels
        icons
        class="border-t border-gray-200 dark:border-zinc-800 relative z-10"
      >
        <TabbarLink
          active={activeTab === "explore"}
          onclick={() => (activeTab = "explore")}
          label="探索"
          colors={{ textActiveIos: "text-orange-500" }}
        >
          {#snippet icon()}
            <ion-icon name="search-outline" style="font-size: 22px;"></ion-icon>
          {/snippet}
        </TabbarLink>
        <TabbarLink
          active={activeTab === "owned"}
          onclick={() => (activeTab = "owned")}
          label="所有"
          colors={{ textActiveIos: "text-orange-500" }}
        >
          {#snippet icon()}
            <ion-icon name="home-outline" style="font-size: 22px;"></ion-icon>
          {/snippet}
        </TabbarLink>
      </Tabbar>
    {/if}
  </div>
</Page>
