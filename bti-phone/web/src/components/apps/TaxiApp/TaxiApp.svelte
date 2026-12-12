<script lang="ts">
  import { onMount } from "svelte";
  import {
    Page,
    Navbar,
    Block,
    List,
    ListItem,
    Button,
    Preloader,
    Dialog,
    DialogButton,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";

  interface TaxiVehicle {
    id: string;
    name: string;
    seats: number;
    passengers: number;
    callFee: number;
    perHundredMeters: number;
    illegalCallFee?: number;
    illegalPerHundredMeters?: number;
    note?: string;
  }

  interface TaxiBreakdown {
    callFee: number;
    distanceFare: number;
    total: number;
  }

  type TaxiStatus = "idle" | "dispatching" | "waiting" | "boarded" | "enroute" | "completed";

  interface TaxiStateResponse {
    available?: boolean;
    state?: TaxiStatus;
    vehicles?: TaxiVehicle[];
    fare?: number;
    distance?: number;
    debt?: number;
    illegal?: boolean;
    /** 'normal' / 'illegal' / 'super' */
    mode?: string;
    illegalMultiplier?: number;
    superMultiplier?: number;
    refundAmount?: number;
    waitSecondsLeft?: number;
    pendingDestination?: string | null;
    estimatedFare?: number;
    breakdown?: TaxiBreakdown | null;
    paidFrom?: "cash" | "bank" | "mixed" | string | null;
    message?: string | null;
  }

  let loading: boolean = $state(true);
  let busy: boolean = $state(false);
  let available: boolean = $state(true);
  let taxiState: TaxiStatus = $state("idle");
  let vehicles: TaxiVehicle[] = $state([]);
  let selectedVehicleId: string | null = $state(null);
  let fare: number = $state(0);
  let distance: number = $state(0);
  let debt: number = $state(0);
  let refundAmount: number = $state(0);
  let waitSecondsLeft: number = $state(0);
  let pendingDestination: string | null = $state(null);
  let estimatedFare: number = $state(0);
  let breakdown: TaxiBreakdown | null = $state(null);
  let paidFrom: string | null = $state(null);
  let errorMessage: string | null = $state(null);

  // 違法モード。交通ルールを守らない代わりに運賃が3倍になる。
  // 倍率はLua側が決めるので、ここでは表示にしか使わない。
  // 走り方は3段。'normal' → 'illegal' → 'super' の順に速く・高くなる
  type RideMode = "normal" | "illegal" | "super";
  let rideMode = $state<RideMode>("normal");
  // 運賃の概算計算は「割増があるか」だけを見るので、派生で持つ
  const illegalMode = $derived(rideMode !== "normal");
  let illegalMultiplier: number = $state(3);
  let superMultiplier: number = $state(5);

  let requestConfirmOpen: boolean = $state(false);
  let cancelConfirmOpen: boolean = $state(false);

  const selectedVehicle: TaxiVehicle | null = $derived(
    vehicles.find((v: TaxiVehicle) => v.id === selectedVehicleId) ?? (vehicles.length > 0 ? vehicles[0] : null)
  );

  // 表示はあくまで概算。**確定額はサーバーが再計算する。**
  // illegalCallFee は違法モードぶんの実額なので、スーパーでは使わず倍率から出す
  const shownCallFee: number = $derived(
    rideMode === "super"
      ? Math.round((selectedVehicle?.callFee ?? 0) * superMultiplier)
      : rideMode === "illegal"
        ? (selectedVehicle?.illegalCallFee ?? Math.round((selectedVehicle?.callFee ?? 0) * illegalMultiplier))
        : (selectedVehicle?.callFee ?? 0)
  );

  function paidFromLabel(val: string | null): string {
    if (val === "cash") return "現金";
    if (val === "bank") return "銀行口座";
    if (val === "mixed") return "現金と銀行口座";
    return "支払い完了";
  }

  function applyState(data: TaxiStateResponse) {
    if (!data || typeof data !== "object") return;
    if (typeof data.available === "boolean") available = data.available;
    if (data.state) taxiState = data.state;
    if (data.vehicles !== undefined) {
      vehicles = Array.isArray(data.vehicles) ? data.vehicles : [];
      if (vehicles.length > 0) {
        if (!selectedVehicleId || !vehicles.some((v: TaxiVehicle) => v.id === selectedVehicleId)) {
          selectedVehicleId = vehicles[0].id;
        }
      }
    }
    if (typeof data.fare === "number") fare = data.fare;
    if (typeof data.distance === "number") distance = data.distance;
    if (typeof data.debt === "number") debt = data.debt;
    if (typeof data.illegalMultiplier === "number" && data.illegalMultiplier > 0) {
      illegalMultiplier = data.illegalMultiplier;
    }
    if (typeof data.superMultiplier === "number" && data.superMultiplier > 0) {
      superMultiplier = data.superMultiplier;
    }
    if (typeof data.refundAmount === "number") refundAmount = data.refundAmount;
    if (typeof data.waitSecondsLeft === "number") waitSecondsLeft = data.waitSecondsLeft;
    if (data.pendingDestination !== undefined) pendingDestination = data.pendingDestination;
    if (typeof data.estimatedFare === "number") estimatedFare = data.estimatedFare;
    if (data.breakdown !== undefined) breakdown = data.breakdown;
    if (data.paidFrom !== undefined) paidFrom = data.paidFrom;
    if (data.message !== undefined && data.message !== null && data.message !== "") {
      errorMessage = data.message;
    }
  }

  useNuiEvent<TaxiStateResponse>("taxi:state", (data) => {
    applyState(data);
  });

  async function loadInitialState() {
    loading = true;
    errorMessage = null;
    try {
      const res = await fetchNui<TaxiStateResponse>("taxiGetState");
      applyState(res);
    } catch (err) {
      console.error("Failed to fetch taxi state:", err);
      errorMessage = "タクシー情報の取得に失敗しました。";
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    loadInitialState();
  });

  $effect(() => {
    if (taxiState !== "waiting" || waitSecondsLeft <= 0) return;
    const timer = setInterval(() => {
      if (waitSecondsLeft > 0) {
        waitSecondsLeft -= 1;
        // 0秒のまま到着画面が残ると閉じる手段が無くなる。
        // 時間切れになったら自分から状態を取り直して畳む。
        if (waitSecondsLeft === 0) {
          loadInitialState();
        }
      }
    }, 1000);
    return () => clearInterval(timer);
  });

  async function handleRequestTaxi() {
    if (!selectedVehicle) return;
    requestConfirmOpen = false;
    busy = true;
    errorMessage = null;
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("taxiRequest", {
        vehicleId: selectedVehicle.id,
        mode: rideMode,
        illegal: illegalMode,
      });
      if (res?.message) {
        errorMessage = res.message;
      }
    } catch (err) {
      console.error("Failed to request taxi:", err);
      errorMessage = "配車要請に失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function handleCancelTaxi() {
    cancelConfirmOpen = false;
    busy = true;
    errorMessage = null;
    try {
      const res = await fetchNui<{ success: boolean; refund?: number; message?: string }>("taxiCancel");
      if (res?.message) {
        errorMessage = res.message;
      }
      // キャンセルは必ず成立する。応答を待って初めて閉じる作りにしない。
      taxiState = "idle";
      loadInitialState();
    } catch (err) {
      console.error("Failed to cancel taxi:", err);
      errorMessage = "配車のキャンセルに失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function handleConfirmDestination() {
    busy = true;
    errorMessage = null;
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("taxiConfirmDestination");
      if (res?.message) {
        errorMessage = res.message;
      }
    } catch (err) {
      console.error("Failed to confirm destination:", err);
      errorMessage = "目的地への出発設定に失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function handlePayDebt() {
    busy = true;
    errorMessage = null;
    try {
      const res = await fetchNui<{ success: boolean; paid?: number; remaining?: number; message?: string }>("taxiPayDebt");
      if (typeof res?.remaining === "number") {
        debt = res.remaining;
      } else if (res?.success) {
        debt = 0;
      }
      if (res?.message) {
        errorMessage = res.message;
      }
    } catch (err) {
      console.error("Failed to pay debt:", err);
      errorMessage = "未払い運賃の支払いに失敗しました。";
    } finally {
      busy = false;
    }
  }

  async function handleCompleteClose() {
    // 明細はLua側にも残っている。先に捨てないと、直後の再取得でまた完了画面に戻ってきて
    // 画面を閉じられなくなる。閉じる操作は冪等・無条件に成立させる。
    taxiState = "idle";
    breakdown = null;
    paidFrom = null;
    fare = 0;
    distance = 0;
    try {
      await fetchNui("taxiDismissReceipt");
    } catch (err) {
      console.error("Failed to dismiss taxi receipt:", err);
    }
    loadInitialState();
  }
</script>

<Page class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar">
  <Navbar title="タクシー" class="ui-navbar" />

  <div class="flex-1 overflow-y-auto no-scrollbar pb-6">
    {#if errorMessage}
      <Block inset strong class="my-2 p-3 bg-red-500/10 border border-red-500/20 text-red-600 dark:text-red-400 text-xs rounded-xl flex items-center justify-between">
        <span>{errorMessage}</span>
        <button
          type="button"
          class="text-red-500 hover:text-red-700 ml-2 font-bold text-sm"
          onclick={() => (errorMessage = null)}
        >
          ✕
        </button>
      </Block>
    {/if}

    {#if loading}
      <!-- 読込中 -->
      <div class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20">
        <Preloader />
        <p class="mt-3 text-sm">タクシー情報を読み込み中...</p>
      </div>
    {:else if !available}
      <!-- 利用不可 -->
      <Block strong inset class="text-center my-6 p-6">
        <ion-icon name="alert-circle-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
        <p class="mt-2 text-sm font-medium text-gray-900 dark:text-white">現在ご利用いただけません</p>
        <Button rounded outline class="mt-4" onclick={loadInitialState}>
          再試行
        </Button>
      </Block>
    {:else if debt > 0}
      <!-- 7. 未払いがあるとき（最優先） -->
      <Block strong inset class="text-center my-6 p-6">
        <ion-icon name="alert-circle" style="font-size: 48px;" class="text-red-500"></ion-icon>
        <h2 class="mt-2 text-base font-bold text-gray-900 dark:text-white">
          未払い運賃があります
        </h2>
        <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
          前回の利用料金が未払いです。支払いを完了するまで新しい配車はご利用いただけません。
        </p>
        <div class="my-5 p-4 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50">
          <p class="text-xs text-red-600 dark:text-red-400">未払い金額</p>
          <p class="text-2xl font-black text-red-600 dark:text-red-400 mt-1">
            ${debt.toLocaleString("ja-JP")}
          </p>
        </div>
        <Button
          rounded
          large
          class="bg-red-600 hover:bg-red-500 text-white font-bold"
          disabled={busy}
          onclick={handlePayDebt}
        >
          支払う
        </Button>
      </Block>
    {:else if taxiState === "idle"}
      <!-- 1. idle: 車種選択 -->
      <Block class="mt-1 mb-2">
        <p class="text-xs text-gray-500 dark:text-gray-400">
          ご利用になる車種を選択してください。
        </p>
      </Block>

      {#if vehicles.length === 0}
        <Block strong inset class="text-center my-6 p-6">
          <ion-icon name="car-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
          <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
            利用可能な車両が見つかりません
          </p>
        </Block>
      {:else}
        <Block class="my-2 space-y-3">
          {#each vehicles as v (v.id)}
            {@const isSelected = selectedVehicle?.id === v.id}
            <button
              type="button"
              class="w-full text-left p-4 rounded-2xl border-2 transition-all block {isSelected
                ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/20 shadow-sm'
                : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1C1C1E] hover:border-gray-300 dark:hover:border-zinc-700'}"
              onclick={() => (selectedVehicleId = v.id)}
            >
              <div class="flex items-center justify-between">
                <span class="text-base font-bold text-gray-900 dark:text-white">{v.name}</span>
                <span class="text-sm font-black {illegalMode ? 'text-red-500' : 'text-amber-600 dark:text-amber-400'}">
                  ${(illegalMode
                    ? (rideMode === "super"
                        ? Math.round(v.callFee * superMultiplier)
                        : (v.illegalCallFee ?? Math.round(v.callFee * illegalMultiplier)))
                    : v.callFee
                  ).toLocaleString("ja-JP")}
                </span>
              </div>

              <div class="mt-1 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>
                  {v.seats}人乗り{#if v.passengers}（乗客{v.passengers}人）{/if}
                </span>
                <span>
                  ${(illegalMode
                    ? (rideMode === "super"
                        ? Math.round(v.perHundredMeters * superMultiplier)
                        : (v.illegalPerHundredMeters ?? Math.round(v.perHundredMeters * illegalMultiplier)))
                    : v.perHundredMeters
                  ).toLocaleString("ja-JP")} / 100m
                </span>
              </div>

              {#if v.note}
                <div class="mt-2 pt-2 border-t border-gray-100 dark:border-zinc-800/80 text-[11px] text-gray-500 dark:text-gray-400">
                  {v.note}
                </div>
              {/if}
            </button>
          {/each}
        </Block>

        <Block class="mt-3">
          <p class="mb-2 text-xs font-bold text-gray-500 dark:text-gray-400">走り方</p>
          <div class="flex flex-col gap-2">
            {#each [{ id: "normal" as RideMode, label: "通常", desc: "交通ルールを守って走ります。" }, { id: "illegal" as RideMode, label: "違法モード", desc: `信号を無視して最短で走ります。運賃は${illegalMultiplier}倍になります。` }, { id: "super" as RideMode, label: "スーパー違法モード", desc: `車線も前の車も無視して突っ切ります。運賃は${superMultiplier}倍になります。` }] as opt (opt.id)}
              <button
                type="button"
                class="w-full text-left p-4 rounded-2xl border-2 transition-all block {rideMode === opt.id
                  ? opt.id === 'normal'
                    ? 'border-blue-500 bg-blue-50 dark:bg-blue-950/20'
                    : opt.id === 'illegal'
                      ? 'border-orange-500 bg-orange-50 dark:bg-orange-950/20'
                      : 'border-red-500 bg-red-50 dark:bg-red-950/20'
                  : 'border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1C1C1E]'}"
                onclick={() => (rideMode = opt.id)}
              >
                <div class="flex items-center justify-between">
                  <span class="text-base font-bold text-gray-900 dark:text-white">{opt.label}</span>
                  <span
                    class="w-5 h-5 rounded-full border-2 flex items-center justify-center {rideMode === opt.id
                      ? 'border-current'
                      : 'border-gray-300 dark:border-zinc-700'}"
                  >
                    {#if rideMode === opt.id}
                      <span class="w-2.5 h-2.5 rounded-full bg-current block"></span>
                    {/if}
                  </span>
                </div>
                <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">{opt.desc}</p>
              </button>
            {/each}
          </div>
        </Block>

        <Block class="mt-4">
          <Button
            rounded
            large
            class="{illegalMode
              ? 'bg-red-500 hover:bg-red-400 text-white'
              : 'bg-amber-500 hover:bg-amber-400 text-black'} font-bold"
            disabled={busy || !selectedVehicle}
            onclick={() => (requestConfirmOpen = true)}
          >
            呼ぶ
          </Button>
        </Block>
      {/if}
    {:else if taxiState === "dispatching"}
      <!-- 2. dispatching: 配車中 -->
      <Block strong inset class="text-center my-6 p-6">
        <div class="flex items-center justify-center gap-2 py-4">
          <div class="w-3 h-3 rounded-full bg-amber-500 animate-pulse"></div>
          <div class="w-3 h-3 rounded-full bg-amber-500 animate-pulse [animation-delay:200ms]"></div>
          <div class="w-3 h-3 rounded-full bg-amber-500 animate-pulse [animation-delay:400ms]"></div>
        </div>
        <h2 class="text-base font-bold text-gray-900 dark:text-white mt-2">
          タクシーが向かっています
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          現在地へ向けて走行中です。到着までそのままお待ちください。
        </p>
      </Block>

      <Block class="mt-4">
        <Button
          rounded
          outline
          class="text-red-500 border-red-500"
          disabled={busy}
          onclick={() => (cancelConfirmOpen = true)}
        >
          キャンセル
        </Button>
      </Block>
    {:else if taxiState === "waiting"}
      <!-- 3. waiting: 到着、乗車待ち -->
      <Block strong inset class="text-center my-6 p-6">
        <ion-icon name="checkmark-circle" style="font-size: 48px;" class="text-emerald-500"></ion-icon>
        <h2 class="text-base font-bold text-gray-900 dark:text-white mt-2">
          到着しました。乗ってください
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          車両に乗車してください。
        </p>

        <div class="my-5 p-4 rounded-2xl bg-gray-100 dark:bg-zinc-800">
          <p class="text-xs text-gray-500 dark:text-gray-400">乗車期限</p>
          <p class="text-2xl font-black mt-1 {waitSecondsLeft <= 30 ? 'text-red-500 animate-pulse' : 'text-gray-900 dark:text-white'}">
            残り {waitSecondsLeft} 秒
          </p>
        </div>
      </Block>

      <Block class="mt-4">
        <Button
          rounded
          outline
          class="text-red-500 border-red-500"
          disabled={busy}
          onclick={() => (cancelConfirmOpen = true)}
        >
          キャンセル
        </Button>
      </Block>
    {:else if taxiState === "boarded"}
      <!-- 4. boarded: 乗車中、目的地がまだ決まっていない -->
      <Block strong inset class="text-center my-4 p-6">
        <ion-icon name="navigate" style="font-size: 48px;" class="text-amber-500"></ion-icon>
        <h2 class="text-base font-bold text-gray-900 dark:text-white mt-2">
          地図に目的地のピンを刺してください
        </h2>
        <p class="text-xs text-gray-500 dark:text-gray-400 mt-1">
          ゲーム内の地図を開いて目的地にピンを刺してください。
        </p>
      </Block>

      {#if pendingDestination}
        <Block strong inset class="my-4 p-4">
          <div class="space-y-2">
            <div>
              <p class="text-xs text-gray-500 dark:text-gray-400">設定された目的地</p>
              <p class="text-base font-bold text-gray-900 dark:text-white">{pendingDestination}</p>
            </div>
            <div>
              <p class="text-xs text-gray-500 dark:text-gray-400">概算運賃</p>
              <p class="text-xl font-black text-amber-500">
                ${(estimatedFare ?? 0).toLocaleString("ja-JP")}
              </p>
            </div>
          </div>
          <div class="mt-4">
            <Button
              rounded
              large
              class="bg-amber-500 hover:bg-amber-400 text-black font-bold"
              disabled={busy}
              onclick={handleConfirmDestination}
            >
              ここへ向かう
            </Button>
          </div>
        </Block>
      {/if}
    {:else if taxiState === "enroute"}
      <!-- 5. enroute: 走行中 -->
      <Block strong inset class="text-center my-4 py-8 bg-zinc-900 text-white rounded-3xl">
        <p class="text-xs text-zinc-400 font-medium">現在の運賃</p>
        <p class="text-5xl font-black tracking-tight text-amber-400 mt-2">
          ${(fare ?? 0).toLocaleString("ja-JP")}
        </p>
        <div class="mt-6 pt-4 border-t border-zinc-800 flex justify-center items-center gap-1 text-zinc-300">
          <span class="text-xs text-zinc-400">走行距離:</span>
          <span class="text-base font-bold">{((distance ?? 0) / 1000).toFixed(1)} km</span>
        </div>
      </Block>

      <Block class="mt-2 text-center">
        <p class="text-xs text-gray-500 dark:text-gray-400">
          目的地まで安全運転で向かっています。
        </p>
      </Block>
    {:else if taxiState === "completed"}
      <!-- 6. completed: 降車後の明細 -->
      <Block strong inset class="my-4 p-5">
        <div class="text-center pb-4 border-b border-gray-200 dark:border-zinc-800">
          <ion-icon name="checkmark-circle" style="font-size: 48px;" class="text-emerald-500"></ion-icon>
          <h2 class="text-base font-bold text-gray-900 dark:text-white mt-1">
            目的地に到着しました
          </h2>
          <p class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            ご利用ありがとうございました
          </p>
        </div>

        <List class="my-3 -mx-4" inset={false} strong={false}>
          <ListItem title="呼出料">
            {#snippet after()}
              <span class="font-semibold">${(breakdown?.callFee ?? 0).toLocaleString("ja-JP")}</span>
            {/snippet}
          </ListItem>
          <ListItem title="走行運賃">
            {#snippet after()}
              <span class="font-semibold">${(breakdown?.distanceFare ?? 0).toLocaleString("ja-JP")}</span>
            {/snippet}
          </ListItem>
          <ListItem title="合計金額">
            {#snippet after()}
              <span class="text-lg font-bold text-amber-500">
                ${(breakdown?.total ?? fare ?? 0).toLocaleString("ja-JP")}
              </span>
            {/snippet}
          </ListItem>
          <ListItem title="支払い元">
            {#snippet after()}
              <span class="text-sm font-medium text-gray-700 dark:text-gray-300">
                {paidFromLabel(paidFrom)}
              </span>
            {/snippet}
          </ListItem>
        </List>

        <div class="mt-4">
          <Button
            rounded
            large
            class="bg-amber-500 hover:bg-amber-400 text-black font-bold"
            onclick={handleCompleteClose}
          >
            閉じる
          </Button>
        </div>
      </Block>
    {/if}
  </div>
</Page>

<!-- 配車確認ダイアログ -->
<Dialog opened={requestConfirmOpen} onBackdropClick={() => (requestConfirmOpen = false)}>
  {#snippet title()}配車の確認{/snippet}
  <p class="text-sm text-gray-600 dark:text-gray-300">
    {selectedVehicle?.name}を{#if illegalMode}違法モードで{/if}呼びますか？<br />
    呼出料として ${shownCallFee.toLocaleString("ja-JP")} がかかります。{#if illegalMode}<br />
      違法モードのため運賃は{illegalMultiplier}倍です。{/if}
  </p>
  {#snippet buttons()}
    <DialogButton onClick={() => (requestConfirmOpen = false)}>キャンセル</DialogButton>
    <DialogButton class="text-amber-500 font-bold" onClick={handleRequestTaxi}>呼ぶ</DialogButton>
  {/snippet}
</Dialog>

<!-- キャンセル確認ダイアログ -->
<Dialog opened={cancelConfirmOpen} onBackdropClick={() => (cancelConfirmOpen = false)}>
  {#snippet title()}配車のキャンセル{/snippet}
  <p class="text-sm text-gray-600 dark:text-gray-300">
    配車をキャンセルしますか？<br />
    返金額: ${(refundAmount ?? 0).toLocaleString("ja-JP")}
  </p>
  {#snippet buttons()}
    <DialogButton onClick={() => (cancelConfirmOpen = false)}>戻る</DialogButton>
    <DialogButton class="text-red-500 font-bold" onClick={handleCancelTaxi}>キャンセルする</DialogButton>
  {/snippet}
</Dialog>
