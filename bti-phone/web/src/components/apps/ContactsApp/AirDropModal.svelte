<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { t } from "../../../store/i18n";
  import { contactsState, type Contact } from "../../../store/contacts";

  interface Props {
    contact: Contact;
    onClose: () => void;
  }

  let { contact, onClose }: Props = $props();

  let nearbyPlayers: { serverId: number; name: string }[] = $state([]);
  let loading = $state(true);
  let sendingId: number | null = $state(null);
  let statusMessage = $state("");
  let isSending = $state(false);
  let sendResult: "success" | "error" | null = $state(null);

  async function loadNearbyPlayers() {
    loading = true;
    statusMessage = "";
    try {
      // 10m以内のプレイヤーを取得
      const list = await fetchNui("getAirDropTargets");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      nearbyPlayers = Array.isArray(list) ? list : [];
    } catch (e) {
      console.warn("Failed to get nearby players", e);
    } finally {
      loading = false;
    }
  }

  async function sendAirDrop(targetServerId: number) {
    if (isSending) return;
    sendingId = targetServerId;
    statusMessage = $t("sending");
    isSending = true;
    sendResult = null;
    try {
      const res = await fetchNui<{ success?: boolean; error?: string }>("airdropContact", {
        targetServerId,
        contact,
      });
      if (!res?.success) {
        if (res?.error === "cooldown") {
          statusMessage = $t("airdropCooldown");
        } else if (res?.error === "too_far") {
          statusMessage = $t("airdropTooFar");
        } else {
          statusMessage = $t("sentFailed");
        }
        sendResult = "error";
        sendingId = null;
        return;
      }
      statusMessage = $t("sentSuccess");
      sendResult = "success";
      setTimeout(() => {
        onClose();
      }, 1500);
    } catch (e) {
      statusMessage = $t("sentFailed");
      sendResult = "error";
      sendingId = null;
    } finally {
      isSending = false;
    }
  }

  onMount(() => {
    loadNearbyPlayers();
  });
</script>

<div
  class="absolute inset-0 bg-black/10 backdrop-blur-sm z-50 flex items-end justify-center pointer-events-auto"
>
  <div
    class="w-full bg-white dark:bg-black rounded-t-[2rem] p-6 pb-8 flex flex-col max-h-[80%] border-t border-white/10 shadow-2xl"
  >
    <!-- ヘッダー -->
    <div
      class="flex items-center justify-between border-b border-white/5 pb-4 mb-4"
    >
      <div class="flex items-center space-x-2">
        <ion-icon
          name="radio-outline"
          class="text-blue-600 text-2xl animate-pulse"
        ></ion-icon>
        <h3 class="text-lg font-bold text-black dark:text-white">AirDrop</h3>
      </div>
      <button
        onclick={onClose}
        class="text-gray-500 dark:text-gray-400 hover:text-black dark:hover:text-white text-sm focus:outline-none"
      >
        {$t("cancel")}
      </button>
    </div>

    <!-- 送信中のステータス -->
    {#if statusMessage}
      <div class="flex flex-col items-center justify-center p-6 space-y-3">
        <div class="relative w-16 h-16 flex items-center justify-center">
          {#if isSending}
            <div class="absolute inset-0 border-4 border-blue-500/20 rounded-full"></div>
            <div class="absolute inset-0 border-4 border-t-blue-500 rounded-full animate-spin"></div>
          {:else if sendResult === 'success'}
            <ion-icon name="checkmark-circle" class="text-green-500 text-6xl"></ion-icon>
          {:else if sendResult === 'error'}
            <ion-icon name="close-circle" class="text-red-500 text-6xl"></ion-icon>
          {/if}
        </div>
        <p class="text-blue-400 text-sm font-semibold">{statusMessage}</p>
      </div>
    {:else if loading}
      <!-- 検索中アニメーション -->
      <div class="flex flex-col items-center justify-center p-8 space-y-4">
        <div class="relative w-20 h-20 flex items-center justify-center">
          <div
            class="absolute w-20 h-20 bg-blue-500/10 rounded-full animate-ping"
          ></div>
          <div class="absolute w-12 h-12 bg-blue-500/20 rounded-full"></div>
          <ion-icon name="search" class="text-blue-400 text-2xl relative z-10"
          ></ion-icon>
        </div>
        <p class="text-gray-400 text-xs animate-pulse">
          {$t("searchingNearby")}
        </p>
      </div>
    {:else if nearbyPlayers.length === 0}
      <!-- デバイスが見つからない場合 -->
      <div
        class="flex flex-col items-center justify-center p-8 space-y-3 text-center"
      >
        <ion-icon name="warning" class="text-yellow-500 text-4xl animate-pulse"
        ></ion-icon>
        <p class="dark:text-gray-300 text-sm font-semibold">
          {$t("noDevicesFound")}
        </p>
        <p class="text-gray-500 text-xs">
          {$t("airdropHelp")}
        </p>
        <button
          onclick={loadNearbyPlayers}
          class="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg transition"
        >
          {$t("retry")}
        </button>
      </div>
    {:else}
      <!-- 周辺プレイヤーリスト -->
      <p class="text-gray-400 text-xs mb-3">
        {$t("airdropTargetSelect")}
      </p>
      <div class="flex-1 overflow-y-auto no-scrollbar space-y-2">
        {#each nearbyPlayers as player}
          <button
            onclick={() => sendAirDrop(player.serverId)}
            disabled={sendingId !== null || isSending}
            class="w-full bg-white/5 hover:bg-white/10 active:scale-[0.98] transition border border-white/5 rounded-xl p-3 flex items-center justify-between text-left focus:outline-none disabled:opacity-50"
          >
            <div class="flex items-center space-x-3">
              <div
                class="w-10 h-10 bg-blue-500/20 text-blue-400 rounded-full flex items-center justify-center font-bold text-sm"
              >
                {player.name.charAt(0)}
              </div>
              <div>
                <h4 class="text-black dark:text-white text-sm font-semibold">
                  {player.name}
                </h4>
                <p class="text-gray-500 text-xs">ID: {player.serverId}</p>
              </div>
            </div>
            <ion-icon name="share-social" class="text-blue-400 text-lg"
            ></ion-icon>
          </button>
        {/each}
      </div>
    {/if}
  </div>
</div>
