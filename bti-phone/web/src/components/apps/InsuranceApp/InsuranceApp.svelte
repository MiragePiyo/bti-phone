<script lang="ts">
  import { onMount } from "svelte";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Block,
    List,
    ListItem,
    Button,
    Preloader,
    Sheet,
  } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { isEnvBrowser } from "../../../utils/misc";
  import { phoneState } from "../../../store/phone";

  interface WreckRow {
    vehicleId: number;
    plate: string;
    model: string;
    label: string;
    fee: number;
    wreckedAt: number;
    garage: string;
  }

  type LoadState = "loading" | "ready" | "error";

  let loadState: LoadState = $state("loading");
  let wrecks: WreckRow[] = $state([]);
  let errorMessage = $state("");

  let confirmTarget: WreckRow | null = $state(null);
  let confirmOpen = $state(false);
  let restoringId: number | null = $state(null);
  let toastMessage: string | null = $state(null);
  let toastIsError = $state(false);

  function closeApp() {
    phoneState.update((s) => ({ ...s, activeApp: null }));
  }

  function formatFee(fee: number) {
    const n = Math.max(0, Math.floor(Number(fee) || 0));
    return `$${n.toLocaleString("en-US")}`;
  }

  function formatWreckedAt(ms: number) {
    const t = Number(ms);
    if (!t || Number.isNaN(t)) return "—";
    return new Date(t).toLocaleString("ja-JP", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  }

  function failureMessage(reason: string | undefined | null): string {
    switch (reason) {
      case "no_funds":
        return "銀行の残高が足りません。";
      case "not_owner":
        return "この車はもうあなたの車ではありません。";
      case "busy":
        return "処理中です。しばらくしてから再度お試しください。";
      case "not_found":
      case "failed":
      default:
        return "戻せませんでした。";
    }
  }

  function showToast(message: string, isError = false) {
    toastMessage = message;
    toastIsError = isError;
    window.setTimeout(() => {
      toastMessage = null;
    }, 4000);
  }

  async function loadWrecks() {
    loadState = "loading";
    errorMessage = "";

    if (isEnvBrowser()) {
      const q = new URLSearchParams(window.location.search);
      if (q.get("empty") === "1") {
        wrecks = [];
        loadState = "ready";
        return;
      }
      if (q.get("error") === "1") {
        errorMessage =
          "保険サービスは準備中です。しばらくしてから再度お試しください。";
        wrecks = [];
        loadState = "error";
        return;
      }
    }

    try {
      const res = await fetchNui<{
        wrecks?: WreckRow[];
        error?: string;
        message?: string;
      }>("getWrecks");

      const list = Array.isArray(res?.wrecks) ? res.wrecks : [];
      wrecks = list;

      if (res?.error) {
        errorMessage =
          res.message ||
          "保険サービスは準備中です。しばらくしてから再度お試しください。";
        loadState = "error";
        return;
      }

      loadState = "ready";
    } catch (err) {
      console.error("getWrecks failed:", err);
      errorMessage = "故障車の一覧を取得できませんでした。";
      wrecks = [];
      loadState = "error";
    }
  }

  function openConfirm(wreck: WreckRow) {
    if (restoringId !== null) return;
    confirmTarget = wreck;
    confirmOpen = true;
  }

  function closeConfirm() {
    confirmOpen = false;
    confirmTarget = null;
  }

  async function executeRestore() {
    if (!confirmTarget || restoringId !== null) return;
    const target = confirmTarget;
    restoringId = target.vehicleId;
    closeConfirm();

    try {
      const res = await fetchNui<{ success?: boolean; reason?: string }>(
        "restoreWreck",
        { vehicleId: target.vehicleId },
      );

      if (res?.success) {
        wrecks = wrecks.filter((w) => w.vehicleId !== target.vehicleId);
        showToast("修理してガレージに戻しました。", false);
      } else {
        showToast(failureMessage(res?.reason), true);
      }
    } catch (err) {
      console.error("restoreWreck failed:", err);
      showToast("戻せませんでした。", true);
    } finally {
      restoringId = null;
    }
  }

  onMount(() => {
    void loadWrecks();
  });

  $effect(() => {
    if (!isEnvBrowser()) return;
    const q = new URLSearchParams(window.location.search);
    if (
      q.get("sheet") === "confirm" &&
      loadState === "ready" &&
      wrecks[0] &&
      !confirmOpen &&
      restoringId === null
    ) {
      openConfirm(wrecks[0]);
    }
  });
</script>

<Page>
  <Navbar title="保険" class="ui-navbar">
    {#snippet left()}
      <NavbarBackLink onclick={closeApp} />
    {/snippet}
  </Navbar>

  {#if loadState === "loading"}
    <Block strong inset class="flex flex-col items-center justify-center h-48 my-4">
      <Preloader />
      <p class="mt-3 text-sm text-gray-500 dark:text-gray-400">読み込み中…</p>
    </Block>
  {:else if loadState === "error"}
    <Block strong inset class="my-4">
      <p class="text-sm font-semibold text-red-600 dark:text-red-400">
        {errorMessage}
      </p>
      <Button large class="mt-4" onClick={loadWrecks}>再読み込み</Button>
    </Block>
  {:else if wrecks.length === 0}
    <Block strong inset class="flex flex-col items-center justify-center my-4 py-8 text-center">
      <ion-icon name="shield-outline" style="font-size: 48px;" class="text-gray-400"></ion-icon>
      <p class="mt-3 text-base font-semibold text-gray-800 dark:text-gray-200">
        故障した車はありません
      </p>
      <p class="mt-2 text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
        大破したまま放置した車は、再起動や退出のあとここに来ます。料金は車両価格の20%です。
      </p>
    </Block>
  {:else}
    <Block strong inset class="my-2">
      <p class="text-sm text-gray-600 dark:text-gray-300">
        故障した車を銀行口座から支払い、修理済みでガレージへ戻せます。
      </p>
    </Block>

    <!-- ListItem の text は2行で切れて「戻り先」とボタンが隠れるので、1台1枚のカードにする -->
    {#each wrecks as wreck (wreck.vehicleId)}
      <Block strong inset class="my-2">
        <p class="text-base font-semibold text-gray-900 dark:text-gray-100">
          {wreck.label || wreck.model}
        </p>
        <p class="text-sm text-gray-600 dark:text-gray-300">ナンバー: {wreck.plate}</p>
        <div class="mt-2 space-y-0.5 text-xs text-gray-500 dark:text-gray-400">
          <div>
            復旧料金:
            <span class="font-semibold text-gray-800 dark:text-gray-200"
              >{formatFee(wreck.fee)}</span
            >
          </div>
          <div>故障日時: {formatWreckedAt(wreck.wreckedAt)}</div>
          <div>戻り先: {wreck.garage || "—"}</div>
        </div>
        <Button
          large
          class="mt-3 w-full bg-blue-600 text-white font-bold disabled:opacity-50"
          disabled={restoringId !== null}
          onClick={() => openConfirm(wreck)}
        >
          {restoringId === wreck.vehicleId ? "処理中…" : "ガレージへ戻す"}
        </Button>
      </Block>
    {/each}
  {/if}

  {#if toastMessage}
    <Block
      strong
      inset
      class="my-3 text-sm font-semibold rounded-xl {toastIsError
        ? 'text-red-600 dark:text-red-400'
        : 'text-green-700 dark:text-green-400'}"
    >
      {toastMessage}
    </Block>
  {/if}

  <div class="pb-6"></div>
</Page>

<Sheet
  opened={confirmOpen && confirmTarget !== null}
  onBackdropClick={closeConfirm}
  class="rounded-t-3xl bg-white dark:bg-zinc-900 border-t border-gray-200 dark:border-zinc-800 shadow-2xl z-50"
>
  {#if confirmTarget}
    <Block strong inset class="pt-4 pb-6">
      <h3 class="text-lg font-bold text-gray-900 dark:text-white mb-2">
        ガレージへ戻しますか？
      </h3>
      <p class="text-sm text-gray-600 dark:text-gray-300 mb-1">
        {confirmTarget.label || confirmTarget.model}
        <span class="font-mono text-xs ml-1">({confirmTarget.plate})</span>
      </p>
      <List strong inset class="my-3">
        <ListItem title="復旧料金" after={formatFee(confirmTarget.fee)} />
        <ListItem title="戻り先のガレージ" after={confirmTarget.garage || "—"} />
      </List>
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-4">
        銀行口座から料金を引き落とし、車両を修理してガレージに戻します。
      </p>
      <div class="grid grid-cols-2 gap-3">
        <Button large onClick={closeConfirm} disabled={restoringId !== null}>
          キャンセル
        </Button>
        <Button
          large
          class="bg-blue-600 text-white font-bold disabled:opacity-50"
          disabled={restoringId !== null}
          onClick={executeRestore}
        >
          戻す
        </Button>
      </div>
    </Block>
  {/if}
</Sheet>
