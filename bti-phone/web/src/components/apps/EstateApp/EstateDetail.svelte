<script lang="ts">
  // 物件詳細画面。購入(未所有時)をここに集約する。売却は無い（§3-4）。
  // 豪邸はギルドの持ち物なので、所有も「自分のもの」も guildId だけで決める。
  // サーバー側の戻り値(success/message)を見て初めて成功として扱う（クライアント推測で通知しない既存ルール）。
  import { fetchNui } from "../../../utils/fetchNui";
  import { Block, Preloader } from "konsta/svelte";
  import ShowcaseVehicleSheet from "./ShowcaseVehicleSheet.svelte";
  import TrophySheet from "./TrophySheet.svelte";
  import { ESTATE_COPY } from "./estateCopy";

  let { estate, myGuild, onchange } = $props<{
    estate: any;
    myGuild: any | null;
    onchange: () => void;
  }>();

  let busy = $state(false);
  let errorMsg = $state("");
  let showcaseSheetOpened = $state(false);
  let trophySheetOpened = $state(false);
  let trophyData: any = $state(null);
  let trophyLoading = $state(false);
  let activeTrophySlot: number | null = $state(null);

  // 自分のギルドが持っている物件か。所有＝guildId があり、自分のもの＝自分のギルドの guildId。
  const isMyGuild = $derived(
    !!estate.guildId && !!myGuild && myGuild.id === estate.guildId
  );

  // トロフィー欄は自分のギルドの物件で、陳列棚が設定されているときだけ表示する
  const showTrophies = $derived(isMyGuild && !!estate.trophyAvailable);

  let dominionRemote = $state<{ show: boolean; canOpen: boolean } | null>(null);
  let dominionRemoteLoading = $state(false);

  async function loadDominionRemoteGate() {
    if (!estate.guildId || !isMyGuild) {
      dominionRemote = null;
      return;
    }
    dominionRemoteLoading = true;
    try {
      dominionRemote = await fetchNui<{ show: boolean; canOpen: boolean }>(
        "estateCanOpenDominion",
        { estateKey: estate.estateKey }
      );
    } catch (err) {
      console.error("Failed to load dominion remote gate:", err);
      dominionRemote = { show: false, canOpen: false };
    } finally {
      dominionRemoteLoading = false;
    }
  }

  async function openDominionFromPhone() {
    busy = true;
    errorMsg = "";
    try {
      await fetchNui("estateOpenDominion", { estateKey: estate.estateKey });
    } catch (err) {
      console.error("Failed to open dominion OS:", err);
      errorMsg = "ドミニオンOS を開けませんでした。";
    } finally {
      busy = false;
    }
  }

  $effect(() => {
    if (estate.estateKey && estate.guildId && isMyGuild) {
      loadDominionRemoteGate();
    } else {
      dominionRemote = null;
    }
  });

  const errorMessages: Record<string, string> = {
    already_owned: "この物件は既に所有されています。",
    insufficient_funds: "銀行残高が不足しています。",
    payment_failed: "支払いに失敗しました。",
    ownership_transfer_failed: "所有権の移転に失敗しました（返金済み）。",
    not_authorized: "この操作を行う権限がありません。",
    invalid_guild: "ギルドが指定されていません。",
    not_owned: "この物件は未所有です。",
    ps_housing_error: "内部エラーが発生しました。",
    not_bound: "この物件はまだ利用できません。",
    showcase_not_configured: "この物件では展示ガレージが利用できません。",
    vehicle_not_found: "ガレージ保管中の自分の車両ではありません。",
    player_not_found: "プレイヤー情報が見つかりません。",
    trophy_not_configured: "この物件ではトロフィー陳列棚が利用できません。",
    invalid_slot: "不正なスロットです。",
    invalid_trophy: "不正なトロフィーです。",
    goal_not_completed: "対応する目標をまだ達成していません。",
    wrong_shop: ESTATE_COPY.errors.wrong_shop,
  };

  function describeError(code?: string) {
    if (!code) return "処理に失敗しました。";
    const mapped = errorMessages[code];
    if (mapped) return mapped;
    if (code.startsWith("先に") && code.endsWith("が要ります")) return code;
    return "処理に失敗しました。";
  }

  async function purchase() {
    if (!myGuild) {
      errorMsg = "ギルドに所属していないため購入できません。";
      return;
    }
    busy = true;
    errorMsg = "";
    try {
      // 支払い方法の切替は無い。所有は買う人の所属ギルドに付き、支払い元はサーバーが決める。
      const payment = { type: "guild", guildId: myGuild.id };
      const res = await fetchNui<{ success: boolean; message?: string }>(
        "estatePurchase",
        { estateKey: estate.estateKey, payment }
      );
      if (res.success) {
        onchange();
      } else {
        errorMsg = describeError(res.message);
      }
    } catch (err) {
      console.error("Failed to purchase estate:", err);
      errorMsg = "購入処理に失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function setShowcaseVehicle(plate: string) {
    if (!plate) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>(
        "estateSetShowcaseVehicle",
        { estateKey: estate.estateKey, plate }
      );
      if (res.success) {
        showcaseSheetOpened = false;
        onchange();
      } else {
        errorMsg = describeError(res.message);
      }
    } catch (err) {
      console.error("Failed to set showcase vehicle:", err);
      errorMsg = "展示車両の設定に失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function loadTrophies() {
    trophyLoading = true;
    try {
      trophyData = await fetchNui<any>("estateGetTrophyCatalog", { estateKey: estate.estateKey });
    } catch (err) {
      console.error("Failed to fetch trophy catalog:", err);
      trophyData = null;
    } finally {
      trophyLoading = false;
    }
  }

  $effect(() => {
    if (showTrophies) loadTrophies();
  });

  async function setTrophy(slot: number, trophyId: string | null) {
    busy = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>(
        "estateSetTrophy",
        { estateKey: estate.estateKey, slot, trophyId }
      );
      if (res.success) {
        trophySheetOpened = false;
        await loadTrophies();
      } else {
        errorMsg = describeError(res.message);
      }
    } catch (err) {
      console.error("Failed to set trophy:", err);
      errorMsg = "トロフィーの設定に失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function showOnMap() {
    if (!estate.coords) return;
    try {
      await fetchNui("setGPS", { x: estate.coords.x, y: estate.coords.y });
    } catch (err) {
      console.error("Failed to set GPS:", err);
    }
  }

</script>

<div class="px-4 pb-6 flex-1 overflow-y-auto no-scrollbar">
  <div
    class="mt-3 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 p-5 flex flex-col items-center text-white"
  >
    <ion-icon name="home" style="font-size: 44px;"></ion-icon>
    <p class="font-bold text-lg mt-2 text-center">{estate.label}</p>
    <p class="text-sm opacity-90 mt-1">
      ${estate.price?.toLocaleString?.() ?? estate.price}
    </p>
    {#if estate.coords}
      <button
        type="button"
        class="mt-3 px-3.5 py-1.5 rounded-full bg-white/20 hover:bg-white/30 text-white text-xs font-semibold flex items-center gap-1.5 transition"
        onclick={showOnMap}
      >
        <ion-icon name="location" style="font-size: 14px;"></ion-icon>
        マップで見る
      </button>
    {/if}
  </div>

  <div
    class="mt-4 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60 divide-y divide-gray-100 dark:divide-zinc-800"
  >
    <div class="flex items-center justify-between px-4 py-3">
      <span class="text-sm text-gray-500 dark:text-gray-400">所有ギルド</span>
      <span class="text-sm font-semibold text-gray-900 dark:text-white">
        {estate.guildId != null ? (estate.guildName ?? "ギルド") : "未所有"}
      </span>
    </div>
  </div>

  {#if estate.guildId != null && estate.showcaseAvailable}
    <div
      class="mt-3 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60 px-4 py-3"
    >
      <div class="flex items-center justify-between">
        <span class="text-sm text-gray-500 dark:text-gray-400">展示ガレージ</span>
        <span class="text-sm font-semibold text-gray-900 dark:text-white">
          {estate.showcase ? `${estate.showcase.label} (${estate.showcase.plate})` : "未設定"}
        </span>
      </div>
      {#if isMyGuild}
        <button
          type="button"
          class="w-full mt-2.5 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 disabled:opacity-50 text-gray-800 dark:text-gray-200 text-sm font-semibold transition flex items-center justify-center gap-1.5"
          disabled={busy}
          onclick={() => (showcaseSheetOpened = true)}
        >
          <ion-icon name="car-sport-outline" style="font-size: 16px;"></ion-icon>
          展示車両を選ぶ
        </button>
      {/if}
    </div>
  {/if}

  {#if estate.guildId != null && dominionRemote?.show}
    <div
      class="mt-3 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60 px-4 py-3"
    >
      {#if dominionRemoteLoading}
        <div class="flex justify-center py-2"><Preloader /></div>
      {:else if dominionRemote.canOpen}
        <button
          type="button"
          class="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition flex items-center justify-center gap-1.5"
          disabled={busy}
          onclick={openDominionFromPhone}
        >
          <ion-icon name="desktop-outline" style="font-size: 16px;"></ion-icon>
          ドミニオンOS を開く
        </button>
      {:else}
        <p class="text-sm text-gray-400 dark:text-gray-500 text-center leading-snug">
          ノエルを迎えると、スマホからドミニオンOS を開けます
        </p>
      {/if}
    </div>
  {/if}

  {#if showTrophies}
    <div
      class="mt-3 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60 px-4 py-3"
    >
      <div class="flex items-center justify-between">
        <span class="text-sm text-gray-500 dark:text-gray-400">トロフィー</span>
        {#if trophyData}
          <span class="text-xs text-gray-400 dark:text-gray-500">
            {Object.keys(trophyData.placed ?? {}).length}/{trophyData.slotCount ?? 0}
          </span>
        {/if}
      </div>
      {#if trophyLoading}
        <div class="flex justify-center py-4"><Preloader /></div>
      {:else if trophyData}
        <div class="mt-2.5 grid grid-cols-5 gap-2">
          {#each Array(trophyData.slotCount ?? 0) as _, i}
            {@const slot = i + 1}
            {@const trophyId = trophyData.placed?.[slot]}
            {@const trophy = trophyData.catalog?.find((t: any) => t.id === trophyId)}
            <button
              type="button"
              class="aspect-square rounded-xl bg-gray-100 dark:bg-zinc-800 hover:bg-gray-200 dark:hover:bg-zinc-700 flex flex-col items-center justify-center text-center p-1 disabled:opacity-50 transition"
              disabled={busy}
              onclick={() => {
                activeTrophySlot = slot;
                trophySheetOpened = true;
              }}
            >
              {#if trophy}
                <ion-icon name="trophy" style="font-size: 20px;" class="text-amber-500"></ion-icon>
                <span class="text-2xs mt-0.5 text-gray-700 dark:text-gray-300 line-clamp-2"
                  >{trophy.label}</span
                >
              {:else}
                <ion-icon name="add-outline" style="font-size: 20px;" class="text-gray-400"
                ></ion-icon>
                <span class="text-2xs mt-0.5 text-gray-400">空き</span>
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}

  {#if errorMsg}
    <Block strong inset class="relative text-center my-3 p-3">
      <p class="text-sm text-red-500">{errorMsg}</p>
    </Block>
  {/if}

  {#if estate.guildId == null}
    <!-- 未所有: 売り場がスマホの物件だけ購入ボタンを出す（§0-3 P1・P2） -->
    {#if estate.shop !== "phone"}
      <Block strong inset class="relative text-center my-3 p-3">
        <p class="text-sm text-gray-600 dark:text-gray-300">{ESTATE_COPY.osOnlyLong}</p>
      </Block>
    {:else}
      {#if myGuild}
        <p class="text-2xs text-gray-400 dark:text-gray-500 mt-1.5 px-1">
          {ESTATE_COPY.fundNote(myGuild.name)}
        </p>
      {:else}
        <p class="text-2xs text-red-400 dark:text-red-500 mt-1.5 px-1">
          {ESTATE_COPY.noGuild}
        </p>
      {/if}
      <button
        type="button"
        class="w-full mt-3 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white font-semibold transition flex items-center justify-center gap-2"
        onclick={purchase}
        disabled={busy || !myGuild}
      >
        {#if busy}
          <Preloader />
          {ESTATE_COPY.buying}
        {:else}
          {ESTATE_COPY.buy}
        {/if}
      </button>
    {/if}
  {:else}
    <!-- 所有中(ギルド所有): メンバー全員がアクセスできる。手放す操作は無い（§3-4） -->
    <div class="mt-5">
      <Block strong inset class="text-center my-0 p-4">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          ギルド所有物件のため、{estate.guildName ?? "ギルド"}のメンバー全員がこの物件（玄関・ガレージ・金庫）にアクセスできます。
        </p>
      </Block>
    </div>
  {/if}
</div>
<ShowcaseVehicleSheet
  bind:opened={showcaseSheetOpened}
  {busy}
  onSelect={(v) => setShowcaseVehicle(v.plate)}
/>

<TrophySheet
  bind:opened={trophySheetOpened}
  {busy}
  catalog={trophyData?.catalog ?? []}
  currentTrophyId={activeTrophySlot != null ? trophyData?.placed?.[activeTrophySlot] : null}
  onSelect={(id) => activeTrophySlot != null && setTrophy(activeTrophySlot, id)}
  onClear={() => activeTrophySlot != null && setTrophy(activeTrophySlot, null)}
/>
