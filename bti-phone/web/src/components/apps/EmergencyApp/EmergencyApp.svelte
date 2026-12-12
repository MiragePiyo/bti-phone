<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { Page, Navbar, List, ListItem, Button, Block } from "konsta/svelte";

  interface BailQuote {
    amount: number;
    fullAmount: number;
    blocked?: boolean;
    reason?: string;
    unpaid?: number;
    jailMinutes?: number;
    discounted?: boolean;
    lawyerName?: string | null;
    lawyerPending?: boolean;
  }

  let loading = $state(false);
  let statusMsg = $state("");
  let success = $state(false);
  let bailQuote = $state<BailQuote | null>(null);

  async function loadBailQuote() {
    try {
      bailQuote = await fetchNui<BailQuote>("getBailQuote");
    } catch {
      bailQuote = null;
    }
  }

  onMount(() => {
    loadBailQuote();
  });

  useNuiEvent("bailUpdated", () => {
    loadBailQuote();
  });

  const isJailed = $derived((bailQuote?.jailMinutes ?? 0) > 0);

  async function handleCall(action: string, label: string) {
    if (loading) return;
    loading = true;
    statusMsg = `${label}を要請中...`;
    success = false;

    try {
      const res = await fetchNui<{ success: boolean; message: string }>(action);
      success = res.success;
      statusMsg =
        res.message ||
        (res.success ? "要請が受理されました" : "要請に失敗しました");
      if (action === "payBail" && res.success) {
        await loadBailQuote();
      }
    } catch (err) {
      console.error(err);
      success = false;
      statusMsg = "通信に失敗しました。";
    } finally {
      loading = false;
      setTimeout(() => {
        statusMsg = "";
      }, 5000);
    }
  }

  async function handleRequestLawyer() {
    if (loading) return;
    loading = true;
    statusMsg = "弁護士に依頼中...";
    success = false;
    try {
      const res = await fetchNui<{ success: boolean; message: string }>(
        "requestLawyer",
      );
      success = res.success;
      statusMsg = res.message || (res.success ? "依頼を送信しました" : "依頼に失敗しました");
      await loadBailQuote();
    } catch (err) {
      console.error(err);
      success = false;
      statusMsg = "通信に失敗しました。";
    } finally {
      loading = false;
      setTimeout(() => {
        statusMsg = "";
      }, 5000);
    }
  }

  function formatMoney(n: number) {
    return n.toLocaleString("ja-JP");
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <Navbar title="緊急" class="ui-navbar" />

  <!-- SOS ヘッダー -->
  <Block class="mt-0">
    <div
      class="bg-gradient-to-br from-red-600 to-rose-700 rounded-3xl p-5 text-white shadow-lg relative overflow-hidden"
    >
      <div class="absolute -right-6 -bottom-6 opacity-10 pointer-events-none">
        <ion-icon name="warning" style="font-size: 150px;"></ion-icon>
      </div>
      <div class="relative z-10 space-y-2">
        <div class="flex items-center gap-2">
          <span class="flex h-2.5 w-2.5 relative">
            <span
              class="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-100 opacity-75"
            ></span>
            <span
              class="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-200"
            ></span>
          </span>
          <span class="text-xs font-bold uppercase tracking-widest text-red-200"
            >Emergency Services</span
          >
        </div>
        <h2 class="text-2xl font-black tracking-tight">緊急通報サービス</h2>
        <p class="text-xs text-red-100/80 leading-relaxed">
          NPC救助隊やロードサービスを要請できます。<br
          />必要に応じて以下のサービスを選択してください。
        </p>
      </div>
    </div>
  </Block>

  <!-- ステータス通知 -->
  {#if statusMsg}
    <Block
      strong
      inset
      class="p-4 my-4 border flex items-start gap-3 {success
        ? 'bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800/50 text-green-700 dark:text-green-400'
        : 'bg-red-50 dark:bg-red-950/20 border-red-200 dark:border-red-800/50 text-red-700 dark:text-red-400'} animate-fade-in"
    >
      <ion-icon
        name={success ? "checkmark-circle" : "alert-circle"}
        class="text-xl mt-0.5 flex-shrink-0"
      ></ion-icon>
      <div class="text-xs font-semibold leading-relaxed">
        {statusMsg}
      </div>
    </Block>
  {/if}

  {#if isJailed && bailQuote}
    <Block class="mt-0">
      <div
        class="bg-gradient-to-br from-indigo-700 to-violet-800 rounded-3xl p-5 text-white shadow-lg"
      >
        <h3 class="text-lg font-black">保釈</h3>
        <p class="text-xs text-indigo-100/80 mt-1 leading-relaxed">
          残り収監 {bailQuote.jailMinutes} 分
          {#if bailQuote.discounted && bailQuote.lawyerName}
            <br />担当: {bailQuote.lawyerName}（割引適用）
          {:else if bailQuote.lawyerPending}
            <br />弁護士の返答待ち...
          {/if}
        </p>
        {#if bailQuote.blocked && bailQuote.reason === "unpaid_fine"}
          <p class="text-xs text-amber-200 mt-2 font-bold">
            未払い罰金 ${formatMoney(bailQuote.unpaid ?? 0)} があるため保釈できません
          </p>
        {:else}
          <p class="text-sm font-bold mt-3">
            保釈金: ${formatMoney(bailQuote.amount)}
            {#if bailQuote.discounted && bailQuote.fullAmount > bailQuote.amount}
              <span class="text-indigo-200 line-through text-xs ml-1"
                >${formatMoney(bailQuote.fullAmount)}</span
              >
            {/if}
          </p>
        {/if}
      </div>
    </Block>

    <List strong inset class="my-2">
      {#if !bailQuote.blocked && !bailQuote.discounted}
        <ListItem title="弁護士を依頼" subtitle="在職弁護士に保釈を依頼">
          {#snippet after()}
            <Button
              inline
              rounded
              class="px-4 py-2 bg-indigo-600 text-white font-bold text-xs"
              disabled={loading || bailQuote?.lawyerPending}
              onclick={handleRequestLawyer}
            >
              依頼
            </Button>
          {/snippet}
        </ListItem>
      {/if}
      {#if !bailQuote.blocked}
        <ListItem title="保釈金を支払う" subtitle="銀行口座から即時釈放">
          {#snippet after()}
            <Button
              inline
              rounded
              class="px-4 py-2 bg-violet-600 text-white font-bold text-xs"
              disabled={loading}
              onclick={() => handleCall("payBail", "保釈")}
            >
              支払う
            </Button>
          {/snippet}
        </ListItem>
      {/if}
    </List>
  {/if}

  <!-- サービスリスト -->
  <List strong inset class="my-2">
    <!-- 救急車要請 -->
    <ListItem title="救急隊" subtitle="回復・蘇生">
      {#snippet media()}
        <div
          class="w-12 h-12 bg-red-500/10 text-red-500 rounded-xl flex items-center justify-center flex-shrink-0"
        >
          <ion-icon name="medkit" style="font-size: 24px;"></ion-icon>
        </div>
      {/snippet}
      {#snippet text()}
        <div class="text-[10px] text-red-500 font-bold mt-1">
          費用: $2,500〜（連続呼び出しで増額）
        </div>
      {/snippet}
      {#snippet after()}
        <Button
          inline
          rounded
          class="px-4 py-2 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white font-bold text-xs"
          disabled={loading}
          onclick={() => handleCall("callAmbulance", "救急隊")}
        >
          呼ぶ
        </Button>
      {/snippet}
    </ListItem>

    <!-- レッカー回収要請 -->
    <ListItem title="レッカー回収" subtitle="所有車をガレージへ回収">
      {#snippet media()}
        <div
          class="w-12 h-12 bg-amber-500/10 text-amber-500 rounded-xl flex items-center justify-center flex-shrink-0"
        >
          <ion-icon name="car-sport" style="font-size: 24px;"></ion-icon>
        </div>
      {/snippet}
      {#snippet text()}
        <div class="text-[10px] text-amber-500 font-bold mt-1">
          費用: 車両により変動
        </div>
      {/snippet}
      {#snippet after()}
        <Button
          inline
          rounded
          class="px-4 py-2 bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-400 hover:to-orange-500 text-white font-bold text-xs"
          disabled={loading}
          onclick={() => handleCall("callTowToGarage", "レッカー車")}
        >
          呼ぶ
        </Button>
      {/snippet}
    </ListItem>

    <!-- ロードサービス修理 -->
    <ListItem title="修理サービス" subtitle="エンジンとボディの修理">
      {#snippet media()}
        <div
          class="w-12 h-12 bg-blue-500/10 text-blue-500 rounded-xl flex items-center justify-center flex-shrink-0"
        >
          <ion-icon name="build" style="font-size: 24px;"></ion-icon>
        </div>
      {/snippet}
      {#snippet text()}
        <div class="text-[10px] text-blue-500 font-bold mt-1">
          費用: $5,000〜$40,000（破損度）
        </div>
      {/snippet}
      {#snippet after()}
        <Button
          inline
          rounded
          class="px-4 py-2 bg-linear-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold text-xs"
          disabled={loading}
          onclick={() => handleCall("callRoadServiceRepair", "修理サービス")}
        >
          呼ぶ
        </Button>
      {/snippet}
    </ListItem>

    <!-- ロードサービス給油 -->
    <ListItem title="給油サービス" subtitle="燃料の補給">
      {#snippet media()}
        <div
          class="w-12 h-12 bg-yellow-500/10 text-yellow-600 rounded-xl flex items-center justify-center flex-shrink-0"
        >
          <ion-icon name="color-fill" style="font-size: 24px;"></ion-icon>
        </div>
      {/snippet}
      {#snippet text()}
        <div class="text-[10px] text-yellow-600 font-bold mt-1">
          費用: $3,000〜$8,000（残量）
        </div>
      {/snippet}
      {#snippet after()}
        <Button
          inline
          rounded
          class="px-4 py-2 bg-linear-to-r from-yellow-400 to-amber-500 hover:from-yellow-300 hover:to-amber-400 text-white font-bold text-xs"
          disabled={loading}
          onclick={() => handleCall("callRoadServiceFuel", "給油サービス")}
        >
          呼ぶ
        </Button>
      {/snippet}
    </ListItem>
  </List>
</Page>
