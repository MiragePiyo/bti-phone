<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { parseServerDate } from "../../../utils/datetime";
  import {
    Page,
    Navbar,
    List,
    ListInput,
    Button,
    Block,
    Tabbar,
    ToolbarPane,
    TabbarLink,
  } from "konsta/svelte";
  import TransactionHistory from "./TransactionHistory.svelte";

  // 銀行口座（pefclの個人口座・共有口座）。デフォルト口座含め全件がここに並ぶ。
  interface BankAccount {
    id: number;
    number: string;
    name: string;
    balance: number;
    isDefault: boolean;
    type: "personal" | "shared";
  }

  let activeTab: "balance" | "transfer" | "history" = $state("balance");
  let loading = $state(true);
  let balance = $state<{ cash: number; bank: number; accounts: BankAccount[] }>({
    cash: 0,
    bank: 0,
    accounts: [],
  });
  let errorMsg = $state("");

  // 送金画面のステート。sourceは "cash" か 口座番号(account.number) のどちらか。
  let targetId = $state("");
  let amount = $state("");
  let sourceKey = $state<string>("cash");
  let transferLoading = $state(false);
  let transferResult: { success: boolean; message: string } | null =
    $state(null);

  // 送金先プレビュー（ID入力時にプレイヤー名/アバターを表示）
  let targetPreview: { name: string; avatar: string } | null = $state(null);
  let previewLoading = $state(false);
  let previewNotFound = $state(false);

  // 履歴画面のステート。どの口座の履歴を見るか（未選択=デフォルト口座）。
  let historyList: any[] = $state([]);
  let historyLoading = $state(false);
  let historyError = $state("");
  let historyAccountNumber = $state<string | undefined>(undefined);

  // 送金元の初期選択（デフォルト口座への切り替え）は初回ロード時だけ行う。
  // 一度でも初期化した後は、ユーザーが手動で「現金」を選んでいてもrefreshData()のたびに
  // 勝手に口座へ戻さない。
  let hasInitializedSource = false;

  async function loadBalance() {
    loading = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{
        cash: number;
        bank: number;
        accounts: BankAccount[];
      }>("getWalletBalance");
      const accounts = Array.isArray(res?.accounts) ? res.accounts : [];
      balance = { cash: res?.cash || 0, bank: res?.bank || 0, accounts };

      // 送金元/履歴フィルタの初期選択をデフォルト口座に合わせる（未選択の場合のみ）
      const defaultAccount = accounts.find((a) => a.isDefault) ?? accounts[0];
      if (sourceKey === "cash" && defaultAccount && !hasInitializedSource) {
        sourceKey = defaultAccount.number;
      }
      if (historyAccountNumber === undefined && defaultAccount) {
        historyAccountNumber = defaultAccount.number;
      }
      hasInitializedSource = true;
    } catch (err) {
      console.error("Failed to fetch balance:", err);
      errorMsg = "残高の取得に失敗しました。";
    } finally {
      loading = false;
    }
  }

  async function loadHistory() {
    historyLoading = true;
    historyError = "";
    try {
      const res = await fetchNui<any[]>("getWalletHistory", {
        accountNumber: historyAccountNumber,
      });
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      historyList = Array.isArray(res) ? res : [];
    } catch (err) {
      console.error("Failed to fetch history:", err);
      historyError = "履歴の取得に失敗しました。";
    } finally {
      historyLoading = false;
    }
  }

  async function refreshData() {
    await loadBalance();
    await loadHistory();
  }

  onMount(() => {
    refreshData();
  });

  function formatMoney(val: number) {
    return "$" + (val || 0).toLocaleString("en-US");
  }

  // 残高タブ: 総資産（現金＋全口座残高）と直近の取引プレビュー
  let totalBalance = $derived(
    (balance.cash || 0) +
      balance.accounts.reduce((sum, a) => sum + (a.balance || 0), 0)
  );
  let recentTx = $derived(historyList.slice(0, 3));

  function formatShortDate(dateStr: string) {
    if (!dateStr) return "";
    const dt = parseServerDate(dateStr);
    if (isNaN(dt.getTime())) return "";
    return `${dt.getMonth() + 1}/${dt.getDate()} ${String(dt.getHours()).padStart(2, "0")}:${String(dt.getMinutes()).padStart(2, "0")}`;
  }

  // 送金タブ: 選択中ソース（"cash" か 口座番号）の残高とクイック金額
  let selectedAccount = $derived(
    balance.accounts.find((a) => a.number === sourceKey)
  );
  let sourceBalance = $derived(
    sourceKey === "cash" ? balance.cash : (selectedAccount?.balance ?? 0)
  );
  const quickAmounts = [1000, 10000, 100000];

  // 銀行口座カードのグラデーション色（口座数が増えても見分けがつくよう順番に割り当てる）
  const BANK_CARD_GRADIENTS = [
    "from-[#1E293B] to-[#0F172A] dark:from-[#27272A] dark:to-[#09090B]",
    "from-[#312E81] to-[#1E1B4B] dark:from-[#3730A3] dark:to-[#1E1B4B]",
    "from-[#7C2D12] to-[#431407] dark:from-[#9A3412] dark:to-[#431407]",
    "from-[#155E75] to-[#083344] dark:from-[#0E7490] dark:to-[#083344]",
  ];
  function setAmount(v: number) {
    amount = String(v);
    transferResult = null;
  }

  // 送信先IDの入力に応じて、プレイヤー名/アバターをデバウンスして取得する
  $effect(() => {
    const numId = parseInt(targetId);
    targetPreview = null;
    previewNotFound = false;

    if (!targetId || !numId || numId <= 0) {
      previewLoading = false;
      return;
    }

    previewLoading = true;
    const timer = setTimeout(async () => {
      try {
        const res = await fetchNui<{ name: string; avatar: string } | null>(
          "getTransferTargetPreview",
          { targetId: numId },
        );
        if (res && res.name) {
          targetPreview = res;
        } else {
          previewNotFound = true;
        }
      } catch (err) {
        console.error("Failed to fetch target preview:", err);
      } finally {
        previewLoading = false;
      }
    }, 400);

    return () => clearTimeout(timer);
  });

  async function handleTransfer() {
    if (!targetId || !amount) return;
    const numAmount = parseInt(amount);

    // 送金上限のチェック（10,000,000ドル）
    const maxLimit = 10000000;
    if (numAmount > maxLimit) {
      transferResult = {
        success: false,
        message: "一度に送金できる上限額は$10,000,000です",
      };
      return;
    }

    // 残高チェック
    if (numAmount > sourceBalance) {
      transferResult = {
        success: false,
        message: `${sourceKey === "cash" ? "現金残高" : "銀行残高"}が不足しています`,
      };
      return;
    }

    transferLoading = true;
    transferResult = null;
    try {
      const res = await fetchNui<{ success: boolean; message: string }>(
        "transferMoney",
        {
          targetId: parseInt(targetId),
          amount: numAmount,
          sourceType: sourceKey === "cash" ? "cash" : "bank",
          sourceAccountNumber: sourceKey === "cash" ? undefined : sourceKey,
        },
      );
      transferResult = res;
      if (res && res.success) {
        // 送金成功時は残高と履歴を再取得
        await refreshData();
        // フォームをリセット
        targetId = "";
        amount = "";
      }
    } catch (err) {
      transferResult = {
        success: false,
        message: "送金リクエストに失敗しました",
      };
    } finally {
      transferLoading = false;
    }
  }

  function getTitle() {
    switch (activeTab) {
      case "balance":
        return "ウォレット";
      case "transfer":
        return "送金する";
      case "history":
        return "電子通帳";
    }
  }
</script>

<!-- fixed 要素(Tabbar等)の containing block を、スマホの実際の表示可能領域(画面領域と同サイズ)に
     限定するラッパー。transform を持たせることで子孫の position:fixed はこの要素基準で配置される
     ようになり、ベゼル込みの携帯グラフィック全体まで配置がはみ出したり、影がベゼル部分まで透けて
     見える問題を防ぐ。※ position:absolute だと「見た目の画面下端」ではなく祖先のスクロール可能
     領域の下端にアンカーされてしまい、コンテンツが長いタブでTabbarがスクロールされてしまうため
     (電子通帳タブで発生)、必ず fixed を使うこと。 -->
<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300 no-scrollbar "
>
  <Navbar title={getTitle()} class="pt-12 sticky pb-2" />

  {#if activeTab === "balance"}
    <!-- 残高タブ (iOS Apple Wallet風) -->
    {#if loading}
      <div class="flex-1 flex items-center justify-center">
        <div
          class="w-8 h-8 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else if errorMsg}
      <Block
        strong
        inset
        class="text-center my-6 flex flex-col items-center justify-center p-6"
      >
        <ion-icon
          name="alert-circle-outline"
          style="font-size: 48px;"
          class="text-red-500"
        ></ion-icon>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          {errorMsg}
        </p>
        <Button class="mt-4" onclick={refreshData}>再試行</Button>
      </Block>
    {:else}
      <div class="flex-1 overflow-y-auto no-scrollbar px-4 space-y-5 pb-10">
        <!-- iOSスタックカードエリア -->
        <div class="relative pt-2 pb-2">
          <!-- 銀行口座カード群 (pefclの個人口座・共有口座すべて。1枚ずつ重ねて表示) -->
          {#each balance.accounts as account, i (account.number)}
            <div
              class="bg-gradient-to-br {BANK_CARD_GRADIENTS[i % BANK_CARD_GRADIENTS.length]} rounded-3xl p-6 text-white shadow-xl border border-gray-800/20 relative overflow-hidden transition-all duration-300 transform hover:-translate-y-1 {i > 0 ? 'mt-[-70px]' : ''}"
              style="z-index: {i + 1};"
            >
              <div
                class="absolute right-6 top-6 w-12 h-8 bg-white/10 rounded-md backdrop-blur-sm border border-white/20 flex items-center justify-center"
              >
                <div class="w-6 h-6 rounded-full bg-red-500/80 -mr-2"></div>
                <div class="w-6 h-6 rounded-full bg-yellow-500/80 -ml-2"></div>
              </div>
              <div
                class="absolute -right-10 -bottom-10 opacity-5 pointer-events-none"
              >
                <ion-icon name="card" style="font-size: 180px;"></ion-icon>
              </div>
              <div class="relative z-10 flex flex-col justify-between h-36">
                <div>
                  <div class="flex items-center gap-1.5 opacity-70">
                    <ion-icon name="business" class="text-xs"></ion-icon>
                    <span class="text-xs font-semibold uppercase tracking-widest truncate max-w-[160px]"
                      >{account.name || "銀行口座"}</span
                    >
                    {#if account.type === "shared"}
                      <span
                        class="px-1.5 py-0.5 bg-white/15 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0"
                        >共有</span
                      >
                    {/if}
                  </div>
                  <h2 class="text-3xl font-bold font-mono tracking-tight mt-2">
                    {formatMoney(account.balance)}
                  </h2>
                </div>
                <div class="flex justify-between items-end">
                  <div class="text-[10px] font-mono opacity-50 uppercase">
                    {account.isDefault ? "Default Account" : "Qbox Bank"}
                  </div>
                  <div class="text-xs font-semibold tracking-wider">
                    •••• {account.number.slice(-4)}
                  </div>
                </div>
              </div>
            </div>
          {/each}

          <!-- 現金 (Cash) カード - 一番手前/重ねる -->
          <div
            class="bg-gradient-to-br from-[#10B981] to-[#059669] rounded-3xl p-6 text-white shadow-2xl border border-green-400/20 relative overflow-hidden {balance.accounts.length > 0 ? 'mt-[-70px]' : ''} transition-all duration-300 transform hover:-translate-y-2"
            style="z-index: {balance.accounts.length + 1};"
          >
            <div class="absolute right-6 top-6 text-2xl opacity-60">
              <ion-icon name="wifi-outline" style="transform: rotate(90deg);"
              ></ion-icon>
            </div>
            <div
              class="absolute -right-10 -bottom-10 opacity-5 pointer-events-none"
            >
              <ion-icon name="cash" style="font-size: 180px;"></ion-icon>
            </div>
            <div class="relative z-10 flex flex-col justify-between h-36">
              <div>
                <div class="flex items-center gap-1.5 opacity-90">
                  <ion-icon name="wallet" class="text-xs"></ion-icon>
                  <span class="text-xs font-bold uppercase tracking-widest"
                    >現金</span
                  >
                </div>
                <h2 class="text-3xl font-bold font-mono tracking-tight mt-2">
                  {formatMoney(balance.cash)}
                </h2>
              </div>
              <div class="flex justify-between items-end">
                <div class="text-[10px] font-mono opacity-80 uppercase">
                  Wallet Cash
                </div>
                <div class="text-xs font-semibold tracking-wider">
                  AVAILABLE NOW
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- クイックアクション (Apple Wallet風の円形ボタン行) -->
        <div class="grid grid-cols-3 gap-3 pt-1">
          {#each [{ id: "transfer", icon: "paper-plane", label: "送金", action: () => (activeTab = "transfer") }, { id: "history", icon: "receipt", label: "電子通帳", action: () => (activeTab = "history") }, { id: "refresh", icon: "sync", label: "更新", action: refreshData }] as act}
            <button
              class="flex flex-col items-center gap-2 group focus:outline-none"
              onclick={act.action}
            >
              <div
                class="w-full aspect-square max-h-14 rounded-2xl bg-white dark:bg-zinc-900 shadow-sm border border-gray-100 dark:border-zinc-800/80 flex items-center justify-center text-blue-500 dark:text-blue-400 group-active:scale-95 transition-transform"
              >
                <ion-icon
                  name={act.icon}
                  style="font-size: 22px;"
                  class={act.id === "refresh" && loading ? "animate-spin" : ""}
                ></ion-icon>
              </div>
              <span
                class="text-[11px] font-semibold text-gray-500 dark:text-gray-400"
                >{act.label}</span
              >
            </button>
          {/each}
        </div>

        <!-- 最近の取引プレビュー -->
        <div class="pt-1">
          <div class="flex items-center justify-between px-1 mb-2">
            <span
              class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500"
              >最近の取引</span
            >
            {#if recentTx.length > 0}
              <button
                class="text-blue-600 dark:text-blue-400 text-xs font-bold active:opacity-60 transition focus:outline-none"
                onclick={() => (activeTab = "history")}
              >
                すべて見る
              </button>
            {/if}
          </div>

          <div
            class="bg-white dark:bg-zinc-900 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-800/80 overflow-hidden"
          >
            {#if historyLoading}
              <div class="py-8 flex items-center justify-center">
                <div
                  class="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin"
                ></div>
              </div>
            {:else if recentTx.length === 0}
              <div
                class="py-8 flex flex-col items-center justify-center gap-1.5 text-gray-400 dark:text-zinc-500"
              >
                <ion-icon name="receipt-outline" style="font-size: 28px;"
                ></ion-icon>
                <span class="text-xs">取引履歴はありません</span>
              </div>
            {:else}
              {#each recentTx as tx, i (tx.id)}
                <div
                  class="flex items-center gap-3 px-4 py-3 {i > 0
                    ? 'border-t border-gray-100 dark:border-zinc-800/60'
                    : ''}"
                >
                  <div
                    class="w-9 h-9 rounded-full flex items-center justify-center shrink-0 {tx.isOutgoing
                      ? 'bg-red-50 dark:bg-red-950/20 text-red-500'
                      : 'bg-green-50 dark:bg-green-950/20 text-green-500'}"
                  >
                    <ion-icon
                      name={tx.isOutgoing ? "arrow-up-outline" : "arrow-down-outline"}
                      class="text-sm"
                    ></ion-icon>
                  </div>
                  <div class="flex-1 min-w-0">
                    <div class="text-sm font-semibold truncate">
                      {tx.targetName || tx.message}
                    </div>
                    <div class="text-[11px] text-gray-400 dark:text-zinc-500">
                      {formatShortDate(tx.date)}
                    </div>
                  </div>
                  <div
                    class="text-sm font-bold font-mono tracking-tight shrink-0 {tx.isOutgoing
                      ? 'text-red-500'
                      : 'text-green-500'}"
                  >
                    {tx.isOutgoing ? "-" : "+"}{formatMoney(tx.amount)}
                  </div>
                </div>
              {/each}
            {/if}
          </div>
        </div>
      </div>
    {/if}
  {:else if activeTab === "transfer"}
    <!-- 送金タブ -->
    <div class="flex-1 overflow-y-auto no-scrollbar px-4 flex flex-col pb-10 space-y-5">
      <!-- 金額ヒーロー入力 -->
      <div class="text-center pt-4 pb-1">
        <div
          class="text-xs font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500 mb-2"
        >
          送金額
        </div>
        <div class="flex items-center justify-center">
          <span
            class="text-3xl font-bold text-gray-300 dark:text-zinc-600 mr-1 leading-none"
            >$</span
          >
          <input
            type="number"
            bind:value={amount}
            oninput={() => (transferResult = null)}
            placeholder="0"
            style="field-sizing: content; min-width: 1ch;"
            class="max-w-[220px] bg-transparent text-center text-5xl font-bold font-mono tracking-tight focus:outline-none placeholder:text-gray-300 dark:placeholder:text-zinc-700"
          />
        </div>
        <div class="text-[11px] text-gray-400 dark:text-zinc-500 mt-2">
          {sourceKey === "cash" ? "現金" : selectedAccount?.name || "銀行口座"}の残高: {formatMoney(
            sourceBalance,
          )}
        </div>
      </div>

      <!-- クイック金額チップ -->
      <div class="grid grid-cols-4 gap-2">
        {#each quickAmounts as q}
          <button
            class="py-2 rounded-xl text-xs font-bold bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800/80 text-gray-700 dark:text-gray-300 shadow-sm active:scale-95 transition focus:outline-none"
            onclick={() => setAmount(q)}
          >
            {q.toLocaleString("en-US")}
          </button>
        {/each}
        <button
          class="py-2 rounded-xl text-xs font-bold bg-blue-500/10 dark:bg-blue-400/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shadow-sm active:scale-95 transition focus:outline-none"
          onclick={() => setAmount(sourceBalance)}
        >
          MAX
        </button>
      </div>

      <!-- 送金元セレクタ（現金＋全口座。口座数に応じて増減する） -->
      <div>
        <span
          class="block text-xs font-bold text-gray-400 dark:text-zinc-500 uppercase tracking-wider mb-2 px-1"
          >送金元</span
        >
        <div class="grid grid-cols-2 gap-3">
          {#each [{ key: "cash", icon: "wallet", label: "現金", bal: balance.cash, badge: null }, ...balance.accounts.map((a) => ({ key: a.number, icon: "business", label: a.name, bal: a.balance, badge: a.type === "shared" ? "共有" : null }))] as src (src.key)}
            <button
              class="p-3.5 rounded-2xl text-left border-2 transition active:scale-[0.98] focus:outline-none {sourceKey ===
              src.key
                ? 'border-blue-500 bg-blue-500/5 dark:bg-blue-400/5'
                : 'border-gray-100 dark:border-zinc-800/80 bg-white dark:bg-zinc-900'}"
              onclick={() => {
                sourceKey = src.key;
                transferResult = null;
              }}
            >
              <div class="flex items-center justify-between mb-1.5">
                <div
                  class="flex items-center gap-1.5 text-xs font-semibold text-gray-500 dark:text-zinc-400 min-w-0"
                >
                  <ion-icon name={src.icon} class="shrink-0"></ion-icon>
                  <span class="truncate">{src.label}</span>
                  {#if src.badge}
                    <span
                      class="px-1.5 py-0.5 bg-gray-100 dark:bg-zinc-800 rounded-full text-[9px] font-bold uppercase tracking-wider shrink-0"
                      >{src.badge}</span
                    >
                  {/if}
                </div>
                {#if sourceKey === src.key}
                  <ion-icon
                    name="checkmark-circle"
                    class="text-blue-500 text-base shrink-0"
                  ></ion-icon>
                {/if}
              </div>
              <div class="text-base font-bold font-mono tracking-tight">
                {formatMoney(src.bal)}
              </div>
            </button>
          {/each}
        </div>
      </div>

      <!-- 送信先ID -->
      <List strong inset class="my-0">
        <ListInput
          label="送信先 ID"
          id="targetIdInput"
          type="number"
          placeholder="プレイヤー接続ID"
          bind:value={targetId}
        >
          {#snippet media()}
            <ion-icon name="person" class="text-gray-400 dark:text-zinc-500"
            ></ion-icon>
          {/snippet}
        </ListInput>
      </List>

      <!-- 送金先プレビュー（ID入力に応じて名前/アバターを表示） -->
      {#if previewLoading}
        <div
          class="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800/80"
        >
          <div
            class="w-10 h-10 rounded-full border-2 border-blue-500 border-t-transparent animate-spin"
          ></div>
          <span class="text-xs text-gray-400 dark:text-zinc-500"
            >プレイヤーを検索中...</span
          >
        </div>
      {:else if targetPreview}
        <div
          class="flex items-center gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800/80 animate-fade-in"
        >
          {#if targetPreview.avatar}
            <img
              src={targetPreview.avatar}
              alt=""
              class="w-10 h-10 rounded-full object-cover shrink-0"
            />
          {:else}
            <div
              class="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-950/20 text-blue-500 flex items-center justify-center shrink-0"
            >
              <ion-icon name="person" style="font-size: 20px;"></ion-icon>
            </div>
          {/if}
          <div class="min-w-0">
            <div
              class="text-[10px] font-bold uppercase tracking-wider text-gray-400 dark:text-zinc-500"
            >
              送金先
            </div>
            <div class="text-sm font-semibold truncate">
              {targetPreview.name}
            </div>
          </div>
        </div>
      {:else if previewNotFound}
        <div
          class="flex items-center gap-2 px-4 py-3 rounded-2xl bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800/50 text-red-600 dark:text-red-400"
        >
          <ion-icon name="alert-circle-outline"></ion-icon>
          <span class="text-xs font-semibold"
            >オンラインのプレイヤーが見つかりません</span
          >
        </div>
      {/if}

      <Button
        large
        rounded
        class="w-full h-14 bg-blue-600 dark:bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:bg-gray-300 text-white font-bold mt-4"
        disabled={transferLoading ||
          !targetId ||
          !amount ||
          parseInt(amount) <= 0}
        onclick={handleTransfer}
      >
        {#if transferLoading}
          <div
            class="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
          ></div>
        {:else}
          <div class="flex items-center justify-center space-x-1.5">
            <ion-icon name="paper-plane"></ion-icon>
            <span>送金を実行</span>
          </div>
        {/if}
      </Button>

      {#if transferResult}
        <div
          class="p-4 rounded-2xl border flex items-start gap-3 {transferResult.success
            ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400'
            : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400'} animate-fade-in"
        >
          <ion-icon
            name={transferResult.success ? "checkmark-circle" : "alert-circle"}
            class="text-xl mt-0.5 shrink-0"
          ></ion-icon>
          <div class="text-xs font-semibold leading-relaxed">
            {transferResult.message}
          </div>
        </div>
      {/if}
    </div>
  {:else if activeTab === "history"}
    <!-- 履歴タブ -->
    <div class="flex flex-col min-h-0 h-full">
      {#if balance.accounts.length > 1}
        <!-- 複数口座がある場合のみ、どの口座の履歴を見るか選べる切り替えチップを出す -->
        <div class="flex gap-2 px-4 pt-1 pb-2 overflow-x-auto no-scrollbar shrink-0">
          {#each balance.accounts as account (account.number)}
            <button
              class="shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold border transition active:scale-95 focus:outline-none {historyAccountNumber ===
              account.number
                ? 'bg-blue-600 border-blue-600 text-white'
                : 'bg-white dark:bg-zinc-900 border-gray-200 dark:border-zinc-800 text-gray-600 dark:text-zinc-400'}"
              onclick={() => {
                if (historyAccountNumber === account.number) return;
                historyAccountNumber = account.number;
                loadHistory();
              }}
            >
              {account.name}{account.type === "shared" ? " (共有)" : ""}
            </button>
          {/each}
        </div>
      {/if}

      <TransactionHistory
        {historyList}
        loading={historyLoading}
        errorMsg={historyError}
        onRefresh={loadHistory}
      />
    </div>

    <!-- 3タブ回避用 -->
    <Block class="mb-15"></Block>
  {/if}

  <!-- iOS風のタブバー -->
  <!-- fixed の包含ブロックはコンポーネント冒頭の transform ラッパー(画面領域と同サイズ)。
       そのため left/right/bottom は「画面領域の内側」からのオフセットで指定する。
       また Konsta 既定の w-full を w-auto! で打ち消し、left/right で幅を決めさせる（右も効くようにする）。
       bgClass="hidden": konsta Tabbar は丸ピルの背後に固定高さの半透明グラデーション矩形(c.bg)を
       常時描画し、ピルの実際の高さと無関係なため下端で背景色が不連続になる「影の切れ目」の原因になる。
       丸ピル自体が自前で背景を持つため、konsta既定の矩形背景は hidden で消す。 -->
  <Tabbar labels class="left-3 right-3 bottom-3 fixed w-auto! " bgClass="hidden" innerClass="h-16!">
    <ToolbarPane>
      <TabbarLink
        active={activeTab === "balance"}
        onclick={() => {
          activeTab = "balance";
          transferResult = null;
        }}
        label="残高"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "balance" ? "wallet" : "wallet-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
      <TabbarLink
        active={activeTab === "transfer"}
        onclick={() => {
          activeTab = "transfer";
          transferResult = null;
        }}
        label="送金"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "transfer"
              ? "paper-plane"
              : "paper-plane-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
      <TabbarLink
        active={activeTab === "history"}
        onclick={() => {
          activeTab = "history";
          transferResult = null;
        }}
        label="電子通帳"
      >
        {#snippet icon()}
          <ion-icon
            name={activeTab === "history" ? "receipt" : "receipt-outline"}
            class="text-xl"
          ></ion-icon>
        {/snippet}
      </TabbarLink>
    </ToolbarPane>
  </Tabbar>
</Page>
</div>

<style>
  /* HTMLのinputを使う際にスピンボタンが表示されないようにする */
  :global(input[type="number"]::-webkit-outer-spin-button),
  :global(input[type="number"]::-webkit-inner-spin-button) {
    -webkit-appearance: none;
    appearance: none;
    margin: 0;
  }
  :global(input[type="number"]) {
    -moz-appearance: textfield;
    appearance: textfield;
  }
</style>
