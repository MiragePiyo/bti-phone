<script lang="ts">
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { fetchNui } from "../../../utils/fetchNui";
  import { t } from "../../../store/i18n";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Preloader,
    Block,
    Searchbar,
    Segmented,
    SegmentedButton,
  } from "konsta/svelte";
  import VehicleList from "./VehicleList.svelte";
  import VehicleDetail from "./VehicleDetail.svelte";

  let vehicles: any[] = $state([]);
  let guildVehicles: any[] = $state([]);
  let inGuild = $state(false);
  let selectedVehicle: any = $state(null);
  let loading = $state(true);
  let errorMsg = $state("");
  let listScrollTop = $state(0);
  let searchKeyword = $state("");

  // 陸上（レッカー/直接配送）と 船・航空機（マリーナ/発着場配送）でタブを分ける。
  // ギルドのタブは両方を1つの一覧にまとめる（設計書 §3）。
  type TabKey = "land" | "seaair" | "guild";
  let activeTab: TabKey = $state("land");

  const SEA_AIR_TYPES = new Set(["boat", "submarine", "heli", "plane"]);

  function categoryOf(v: any): "land" | "seaair" {
    // vehicleType が正。取得できない古いレスポンス向けに deliveryMode でも判定する
    if (SEA_AIR_TYPES.has(v.vehicleType)) return "seaair";
    if (v.deliveryMode === "marina" || v.deliveryMode === "airfield") return "seaair";
    return "land";
  }

  // 車両名・モデル名・ナンバープレートを対象に部分一致（大文字小文字を無視）で絞り込む
  function matchesKeyword(v: any, keyword: string) {
    if (!keyword) return true;
    const name = (v.name || "").toLowerCase();
    const model = (v.model || v.vehicle || "").toLowerCase();
    const plate = (v.plate || "").toLowerCase();
    return name.includes(keyword) || model.includes(keyword) || plate.includes(keyword);
  }

  let landVehicles = $derived(vehicles.filter((v) => categoryOf(v) === "land"));
  let seaAirVehicles = $derived(vehicles.filter((v) => categoryOf(v) === "seaair"));

  let filteredVehicles = $derived.by(() => {
    const keyword = searchKeyword.trim().toLowerCase();
    const base =
      activeTab === "guild"
        ? guildVehicles
        : activeTab === "seaair"
          ? seaAirVehicles
          : landVehicles;
    return base.filter((v) => matchesKeyword(v, keyword));
  });

  async function loadVehicles(opts?: { quiet?: boolean }) {
    if (!opts?.quiet) {
      loading = true;
    }
    errorMsg = "";
    try {
      const [personalRes, guildRes] = await Promise.all([
        fetchNui<any[]>("getVehicles"),
        fetchNui<any>("getGuildVehicles").catch(() => ({
          inGuild: false,
          vehicles: [],
        })),
      ]);
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      vehicles = Array.isArray(personalRes) ? personalRes : [];
      inGuild = guildRes?.inGuild === true;
      guildVehicles = Array.isArray(guildRes?.vehicles) ? guildRes.vehicles : [];
      if (!inGuild && activeTab === "guild") {
        activeTab = "land";
      }
      if (selectedVehicle) {
        const plate = selectedVehicle.plate;
        const allVehicles = [...vehicles, ...guildVehicles];
        selectedVehicle = allVehicles.find((v) => v.plate === plate) ?? selectedVehicle;
      }
    } catch (err) {
      console.error("Failed to fetch vehicles:", err);
      errorMsg = get(t)("garageLoadFailed");
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadVehicles();
  });

  function selectVehicle(vehicle: any) {
    selectedVehicle = vehicle;
  }

  function handleBack() {
    if (selectedVehicle) {
      selectedVehicle = null;
    }
  }

  function handleVehicleChanged() {
    loadVehicles({ quiet: true });
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar"
>
  {#if selectedVehicle}
    <!-- 詳細画面のヘッダー（Backボタンあり） -->
    <Navbar
      title={selectedVehicle.name || selectedVehicle.model}
      class="ui-navbar"
    >
      {#snippet left()}
        <NavbarBackLink text="戻る" onclick={handleBack} />
      {/snippet}
    </Navbar>
    <VehicleDetail vehicle={selectedVehicle} onchanged={handleVehicleChanged} />
  {:else}
    <!-- リスト画面のヘッダー（Backボタンなし） -->
    <Navbar title={$t("garageTitle")} class="ui-navbar">
      {#snippet subnavbar()}
        <Searchbar
          placeholder={$t("garageSearchPlaceholder")}
          bind:value={searchKeyword}
          onClear={() => (searchKeyword = "")}
          disableButton={false}
          class="w-full"
        />
      {/snippet}
    </Navbar>

    {#if !loading && !errorMsg}
      <Block class="my-2">
        <Segmented strong rounded class="my-0">
          <SegmentedButton
            active={activeTab === "land"}
            onclick={() => (activeTab = "land")}
          >
            <span class="text-[12px] whitespace-nowrap"
              >{$t("garageTabLand")} ({landVehicles.length})</span
            >
          </SegmentedButton>
          <SegmentedButton
            active={activeTab === "seaair"}
            onclick={() => (activeTab = "seaair")}
          >
            <span class="text-[12px] whitespace-nowrap"
              >{$t("garageTabSeaAir")} ({seaAirVehicles.length})</span
            >
          </SegmentedButton>
          {#if inGuild}
            <SegmentedButton
              active={activeTab === "guild"}
              onclick={() => (activeTab = "guild")}
            >
              <span class="text-[12px] whitespace-nowrap"
                >{$t("garageTabGuild")} ({guildVehicles.length})</span
              >
            </SegmentedButton>
          {/if}
        </Segmented>
      </Block>
    {/if}

    {#if loading}
      <div
        class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20"
      >
        <Preloader />
        <p class="mt-3 text-sm">{$t("garageLoading")}</p>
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
          onclick={() => loadVehicles()}
        >
          {$t("garageRetry")}
        </button>
      </Block>
    {:else}
      <VehicleList
        vehicles={filteredVehicles}
        onselect={selectVehicle}
        emptyMessage={searchKeyword.trim()
          ? $t("garageEmptySearch")
          : activeTab === "guild"
            ? $t("garageEmptyGuild")
            : activeTab === "seaair"
              ? $t("garageEmptySeaAir")
              : $t("garageEmptyLand")}
        bind:scrollTop={listScrollTop}
      />
    {/if}
  {/if}
</Page>
