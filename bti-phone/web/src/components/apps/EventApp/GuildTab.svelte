<script lang="ts">
  // イベントアプリ「ギルド」タブ。BOTAI 単一ギルドの残高・入金・メンバー一覧。
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { Block, Preloader } from "konsta/svelte";

  let { onchange } = $props<{
    myCitizenId?: string | null;
    onchange: () => void;
  }>();

  let loading = $state(true);
  let busy = $state(false);
  let errorMsg = $state("");
  let myGuild: any = $state(null);

  let depositAmount = $state("");
  let depositMethod: "cash" | "bank" = $state("bank");

  const errorMessages: Record<string, string> = {
    not_authorized: "この操作を行う権限がありません。",
    invalid_amount: "金額が正しくありません。",
    invalid_payment_method: "支払い方法が正しくありません。",
    guild_not_found: "ギルドが見つかりません。",
    insufficient_funds: "所持金または銀行残高が不足しています。",
    deposit_failed: "入金に失敗しました。",
  };

  function describeError(code?: string) {
    if (!code) return "処理に失敗しました。";
    return errorMessages[code] ?? "処理に失敗しました。";
  }

  async function load() {
    loading = true;
    errorMsg = "";
    try {
      myGuild = (await fetchNui<any>("guildGetMyGuild")) ?? null;
    } catch (err) {
      console.error("Failed to fetch guild data:", err);
      errorMsg = "ギルドデータの取得に失敗しました。";
    } finally {
      loading = false;
    }
  }

  onMount(() => {
    load();
  });

  async function deposit() {
    if (!myGuild) return;
    const amount = Math.floor(Number(depositAmount));
    if (!amount || amount <= 0) return;

    busy = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; message?: string }>("guildDeposit", {
        guildId: myGuild.id,
        amount,
        paymentMethod: depositMethod,
      });
      if (res.success) {
        depositAmount = "";
        await load();
        onchange();
      } else {
        errorMsg = describeError(res.message);
      }
    } catch (err) {
      console.error("Failed to deposit to guild account:", err);
      errorMsg = "入金に失敗しました。";
    } finally {
      busy = false;
    }
  }
</script>

<div class="px-4 pb-6 flex-1 overflow-y-auto no-scrollbar mt-1">
  {#if loading}
    <div class="relative flex-1 flex flex-col items-center justify-center text-gray-500 dark:text-gray-400 mt-20">
      <Preloader />
      <p class="mt-3 text-sm">ギルドデータを読み込み中...</p>
    </div>
  {:else}
    {#if errorMsg}
      <Block strong inset class="relative text-center my-3 p-3">
        <p class="text-sm text-red-500">{errorMsg}</p>
      </Block>
    {/if}

    {#if !myGuild}
      <Block strong inset class="relative text-center my-3 p-4">
        <p class="text-sm text-gray-600 dark:text-gray-300">
          ギルド情報を取得できませんでした。しばらくしてから再度お試しください。
        </p>
      </Block>
    {:else}
      <div class="mt-5 rounded-2xl bg-gradient-to-br from-indigo-500 to-purple-600 p-5 flex flex-col items-center text-white">
        <ion-icon name="shield" style="font-size: 40px;"></ion-icon>
        <p class="font-bold text-lg mt-2 text-center">{myGuild.name} [{myGuild.tag}]</p>
        <p class="text-sm opacity-90 mt-1">
          共有口座残高: ${myGuild.balance?.toLocaleString?.() ?? myGuild.balance ?? 0}
        </p>
      </div>

      <p class="text-2xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-1 mt-4">
        共有口座に入金
      </p>
      <div class="mt-1.5 flex flex-col gap-2">
        <div class="flex gap-1.5 p-1 rounded-xl bg-gray-100 dark:bg-zinc-900">
          <button
            type="button"
            class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition {depositMethod === 'bank'
              ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-white shadow'
              : 'text-gray-500 dark:text-gray-400'}"
            onclick={() => (depositMethod = "bank")}
          >
            銀行口座
          </button>
          <button
            type="button"
            class="flex-1 py-1.5 rounded-lg text-xs font-semibold transition {depositMethod === 'cash'
              ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-white shadow'
              : 'text-gray-500 dark:text-gray-400'}"
            onclick={() => (depositMethod = "cash")}
          >
            現金
          </button>
        </div>
        <div class="flex gap-2">
          <input
            type="number"
            inputmode="numeric"
            placeholder="金額"
            bind:value={depositAmount}
            class="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60 text-sm text-gray-900 dark:text-white"
          />
          <button
            type="button"
            class="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-sm font-semibold transition"
            disabled={busy || !depositAmount || Number(depositAmount) <= 0}
            onclick={deposit}
          >
            入金
          </button>
        </div>
      </div>

      <p class="text-2xs font-bold text-gray-400 dark:text-gray-500 uppercase tracking-wider px-1 mt-4">
        メンバー（{myGuild.members?.length ?? 0}人）
      </p>
      <div class="mt-1.5 flex flex-col gap-1.5">
        {#each myGuild.members ?? [] as m (m.citizenid)}
          <div class="flex items-center px-3.5 py-2.5 rounded-xl bg-white dark:bg-zinc-900 border border-gray-200/60 dark:border-zinc-700/60">
            <span class="text-sm text-gray-800 dark:text-gray-200 truncate">{m.name}</span>
          </div>
        {/each}
      </div>
    {/if}
  {/if}
</div>
