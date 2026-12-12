<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { phoneState } from "../../../store/phone";
  import {
    Block,
    BlockTitle,
    List,
    ListItem,
    Button,
    Progressbar,
  } from "konsta/svelte";
  import noImage from "@assets/noimage.png";

  let { vehicle, onchanged }: { vehicle: any; onchanged?: () => void } =
    $props();

  function isInsuranceWreck(v: { garage?: string }) {
    return v.garage === "bti_insurance";
  }

  let insuranceWreck = $derived(isInsuranceWreck(vehicle));
  let stateInfo = $derived(getStateLabel(vehicle));

  // 状態の日本語マッピングとCSSクラス
  function getStateLabel(v: { state?: number; garage?: string }) {
    if (isInsuranceWreck(v)) {
      return {
        text: "故障（保険で復旧）",
        class:
          "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300",
      };
    }
    const state = v.state ?? 0;
    switch (state) {
      case 0:
        return {
          text: "出庫中",
          class:
            "bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400",
        };
      case 1:
        return {
          text: "ガレージ保管",
          class:
            "bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400",
        };
      case 2:
        return {
          text: "警察押収",
          class: "bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400",
        };
      default:
        return {
          text: "不明 / 行方不明",
          class:
            "bg-gray-100 text-gray-800 dark:bg-gray-800 dark:text-gray-400",
        };
    }
  }

  // 画像読み込みエラー時のフォールバック
  function handleImageError(e: Event) {
    const img = e.target as HTMLImageElement;
    img.src = noImage;
  }

  let actionLoading = $state(false);
  let actionResult: { success: boolean; message: string } | null = $state(null);

  let deliveryMode = $derived(vehicle.deliveryMode || "flatbed");
  let deliveryLabel = $derived(
    vehicle.deliveryLabel || "レッカー車で配送します",
  );
  let deliveryButtonLabel = $derived(
    vehicle.deliveryButtonLabel || "レッカー手配",
  );
  let canRequestDelivery = $derived(
    !insuranceWreck &&
      vehicle.state !== 0 &&
      vehicle.state !== 2 &&
      deliveryMode !== "blocked",
  );

  function openInsuranceApp() {
    phoneState.update((s) => ({ ...s, activeApp: "insurance" }));
  }
  let deliveryIcon = $derived.by(() => {
    switch (deliveryMode) {
      case "marina":
        return "boat";
      case "airfield":
        return "airplane";
      case "direct":
        return "car";
      default:
        return "car-sport";
    }
  });

  // 位置追跡ボタンの処理
  async function trackVehicle() {
    if (actionLoading) return;
    actionLoading = true;
    actionResult = null;

    try {
      const res = await fetchNui<{ success: boolean; message: string }>(
        "trackVehicle",
        { plate: vehicle.plate, state: vehicle.state, garage: vehicle.garage },
      );
      actionResult = res;
    } catch (err) {
      console.error(err);
      actionResult = {
        success: false,
        message: "車両の追跡リクエストに失敗しました。",
      };
    } finally {
      actionLoading = false;
    }
  }

  // レッカー手配の処理
  async function requestTow() {
    if (actionLoading) return;
    actionLoading = true;
    actionResult = null;

    try {
      const res = await fetchNui<{ success: boolean; message: string }>(
        "requestTow",
        { plate: vehicle.plate },
      );
      actionResult = res;
      if (res?.success) onchanged?.();
    } catch (err) {
      console.error(err);
      actionResult = {
        success: false,
        message: "配送手配に失敗しました。",
      };
    } finally {
      actionLoading = false;
    }
  }
</script>

<!-- 車両概要スペック -->
<Block strong inset class="mt-2">
  <img
    src="https://docs-backend.fivem.net/vehicles/{(
      vehicle.model ||
      vehicle.vehicle ||
      ''
    ).toLowerCase()}.webp"
    alt={vehicle.name || vehicle.model}
    class="w-full h-full object-cover"
    onerror={handleImageError}
  />
  <!-- 状態タグ -->
  <span
    class="absolute top-4 right-4 px-3 py-1 rounded-full text-xs font-bold shadow-md {stateInfo.class}"
  >
    {stateInfo.text}
  </span>
  <Block class="my-4 space-y-2.5">
    <div class="flex justify-between items-baseline">
      <h2
        class="text-xl font-bold tracking-tight text-gray-900 dark:text-white"
      >
        {vehicle.name || vehicle.model}
      </h2>
      <span
        class="text-xs font-mono font-bold text-gray-400 bg-gray-100 dark:bg-zinc-800 px-2 py-0.5 rounded border border-gray-200/30 dark:border-zinc-700/30"
      >
        {vehicle.plate}
      </span>
    </div>

    <div class="text-xs text-gray-500 dark:text-gray-400 font-medium">
      {#if vehicle.garage && vehicle.state === 1}
        保管場所: <span class="text-gray-700 dark:text-gray-300 font-bold"
          >{vehicle.garage}</span
        >
      {:else if vehicle.state === 0}
        ステータス: <span class="text-green-600 dark:text-green-400 font-bold"
          >出庫中 (街のどこかにあります)</span
        >
      {:else if insuranceWreck}
        ステータス: <span class="text-amber-600 dark:text-amber-400 font-bold"
          >故障（保険アプリから復旧できます）</span
        >
      {:else if vehicle.state === 2}
        ステータス: <span class="text-red-500 dark:text-red-400 font-bold"
          >警察押収中</span
        >
      {/if}
    </div>

    {#if deliveryMode === "blocked"}
      <p class="text-xs text-red-500 dark:text-red-400 font-medium">
        {deliveryLabel}
      </p>
    {:else if vehicle.state !== 0 && vehicle.state !== 2}
      <p class="text-xs text-amber-600 dark:text-amber-400 font-medium">
        {deliveryLabel}
      </p>
    {/if}
  </Block>

  <!-- 車両アクション -->
  {#if insuranceWreck}
    <Block class="my-4">
      <Button
        large
        rounded
        class="w-full bg-gradient-to-r from-slate-600 to-slate-800 text-white font-bold shadow-md"
        onclick={openInsuranceApp}
      >
        <div class="flex items-center justify-center space-x-1.5">
          <ion-icon name="shield-checkmark" style="font-size: 18px;"></ion-icon>
          <span>保険アプリを開く</span>
        </div>
      </Button>
    </Block>
  {:else}
    <Block class="my-4 grid grid-cols-2 gap-3">
      <!-- GPS追跡ボタン -->
      <Button
        large
        rounded
        class="bg-gradient-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold shadow-md disabled:opacity-50"
        onclick={trackVehicle}
        disabled={actionLoading}
      >
        <div class="flex items-center justify-center space-x-1.5">
          <ion-icon name="navigate" style="font-size: 18px;"></ion-icon>
          <span>GPS追跡</span>
        </div>
      </Button>

      <!-- 配送手配ボタン -->
      <Button
        large
        rounded
        class="bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold shadow-md disabled:opacity-50"
        onclick={requestTow}
        disabled={actionLoading || !canRequestDelivery}
      >
        <div class="flex items-center justify-center space-x-1.5">
          <ion-icon name={deliveryIcon} style="font-size: 18px;"></ion-icon>
          <span>{deliveryButtonLabel}</span>
        </div>
      </Button>
    </Block>
  {/if}
</Block>

<!-- 車両コンディション -->
<BlockTitle class="uppercase">コンディション</BlockTitle>
<List strong inset>
  <!-- 燃料 -->
  <ListItem>
    {#snippet title()}
      <div class="flex items-center gap-1.5 text-sm font-semibold">
        <ion-icon name="water" class="text-blue-500"></ion-icon>
        <span>燃料</span>
      </div>
    {/snippet}
    {#snippet after()}
      <div class="text-blue-500 font-mono text-sm">
        {Math.round(vehicle.fuel ?? 100)}%
      </div>
    {/snippet}
    {#snippet footer()}
      <div class="pt-1.5 w-full">
        <Progressbar
          progress={(vehicle.fuel ?? 100) / 100}
          colors={{ activeBgIos: "bg-blue-500" }}
        />
      </div>
    {/snippet}
  </ListItem>

  <!-- エンジン -->
  <ListItem>
    {#snippet title()}
      <div class="flex items-center gap-1.5 text-sm font-semibold">
        <ion-icon name="information-circle" class="text-amber-500"></ion-icon>
        <span>エンジン状態</span>
      </div>
    {/snippet}
    {#snippet after()}
      <div class="text-amber-500 font-mono text-sm">
        {Math.round((vehicle.engine ?? 1000) / 10)}%
      </div>
    {/snippet}
    {#snippet footer()}
      <div class="pt-1.5 w-full">
        <Progressbar
          progress={(vehicle.engine ?? 1000) / 10 / 100}
          colors={{ activeBgIos: "bg-amber-500" }}
        />
      </div>
    {/snippet}
  </ListItem>

  <!-- ボディ -->
  <ListItem>
    {#snippet title()}
      <div class="flex items-center gap-1.5 text-sm font-semibold">
        <ion-icon name="shield-checkmark" class="text-green-500"></ion-icon>
        <span>車体状態</span>
      </div>
    {/snippet}
    {#snippet after()}
      <div class="text-green-500 font-mono text-sm">
        {Math.round((vehicle.body ?? 1000) / 10)}%
      </div>
    {/snippet}
    {#snippet footer()}
      <div class="pt-1.5 w-full">
        <Progressbar
          progress={(vehicle.body ?? 1000) / 10 / 100}
          colors={{ activeBgIos: "bg-green-500" }}
        />
      </div>
    {/snippet}
  </ListItem>
</List>

<!-- アクションの結果表示（簡易通知） -->
{#if actionResult}
  <Block
    strong
    inset
    class="my-3 p-3.5 border text-xs font-semibold rounded-xl flex items-start space-x-2 {actionResult.success
      ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-900 text-green-700 dark:text-green-400'
      : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-900 text-red-700 dark:text-red-400'}"
  >
    <ion-icon
      name={actionResult.success
        ? "checkmark-circle-outline"
        : "alert-circle-outline"}
      style="font-size: 16px;"
      class="mt-0.5 flex-shrink-0"
    ></ion-icon>
    <span>{actionResult.message}</span>
  </Block>
{/if}
