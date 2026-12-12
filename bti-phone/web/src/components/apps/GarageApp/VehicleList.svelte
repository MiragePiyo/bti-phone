<script lang="ts">
  import { List, ListItem, Block } from 'konsta/svelte';
  import noImage from "@assets/noimage.png";

  let { vehicles = [], scrollTop = $bindable(0), onselect, emptyMessage = "所有している車両がありません" }: {
    vehicles: any[];
    scrollTop?: number;
    onselect?: (vehicle: any) => void;
    emptyMessage?: string;
  } = $props();

  function selectVehicle(vehicle: any) {
    onselect?.(vehicle);
  }

  function isInsuranceWreck(vehicle: { garage?: string; state?: number }) {
    return vehicle.garage === "bti_insurance";
  }

  // 状態の日本語マッピングとCSSクラス
  function getStateLabel(vehicle: { state?: number; garage?: string }) {
    if (isInsuranceWreck(vehicle)) {
      return {
        text: "故障（保険で復旧）",
        class:
          "bg-amber-100 text-amber-900 dark:bg-amber-900/30 dark:text-amber-300",
      };
    }
    const state = vehicle.state ?? 0;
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
</script>

<div class="relative">
  {#if vehicles.length === 0}
    <Block strong inset class="flex flex-col items-center justify-center h-48 text-gray-500 dark:text-gray-400 my-4">
      <ion-icon name="car-outline" style="font-size: 48px;"></ion-icon>
      <p class="mt-2 text-sm">{emptyMessage}</p>
    </Block>
  {:else}
    <List strong inset class="my-2">
      {#each vehicles as vehicle}
        {@const stateInfo = getStateLabel(vehicle)}
        <ListItem 
          title={vehicle.name || vehicle.model}
          link
          onclick={() => selectVehicle(vehicle)}
        >
          <!-- 車両画像 -->
          {#snippet media()}
            <div
              class="w-20 h-14 bg-gray-100 dark:bg-gray-800 rounded-lg overflow-hidden flex items-center justify-center flex-shrink-0"
            >
              <img
                src="https://docs-backend.fivem.net/vehicles/{(
                  vehicle.model ||
                  vehicle.vehicle ||
                  ''
                ).toLowerCase()}.webp"
                alt={vehicle.name || vehicle.model}
                class="w-full h-full object-cover object-left"
                loading="lazy"
                decoding="async"
                onerror={handleImageError}
              />
            </div>
          {/snippet}

          <!-- 車両情報 -->
          {#snippet subtitle()}
            <div class="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              ナンバー: <span class="font-mono text-gray-700 dark:text-gray-300 font-medium">{vehicle.plate}</span>
            </div>
          {/snippet}

          {#snippet text()}
            <div class="flex items-center space-x-2 mt-1.5">
              <span class="px-2 py-0.5 rounded text-[10px] font-semibold {stateInfo.class}">
                {stateInfo.text}
              </span>
              {#if vehicle.garage && vehicle.state === 1}
                <span class="text-[10px] text-gray-400 dark:text-gray-500 truncate max-w-[100px]">
                  {vehicle.garage}
                </span>
              {/if}
            </div>
          {/snippet}
        </ListItem>
      {/each}
    </List>
  {/if}
  </div>
