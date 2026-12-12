<script lang="ts">
  // 展示ガレージに飾る車両の選択シート。NearbyPlayerSheet.svelteと同じSheet構成に、
  // GarageAppの一覧表示(VehicleList)をそのまま流用する。一覧はestateGetShowcaseCandidates
  // (bti-phone/server/server.lua)で、ガレージ保管中(state=1)かつ車・バイク・自転車のみに
  // サーバー側で絞り込み済み(GarageApp共通のgetVehiclesは全車種を返すため展示専用の
  // エンドポイントを分けている)。
  import { fetchNui } from "../../../utils/fetchNui";
  import { Preloader, Sheet } from "konsta/svelte";
  import VehicleList from "../GarageApp/VehicleList.svelte";

  let { opened = $bindable(false), busy = false, onSelect } = $props<{
    opened: boolean;
    busy?: boolean;
    onSelect: (vehicle: any) => void;
  }>();

  let loading = $state(false);
  let vehicles: any[] = $state([]);

  async function load() {
    loading = true;
    try {
      const res = await fetchNui<any[]>("estateGetShowcaseCandidates");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      vehicles = Array.isArray(res) ? res : [];
    } catch (err) {
      console.error("Failed to fetch vehicles:", err);
      vehicles = [];
    } finally {
      loading = false;
    }
  }

  $effect(() => {
    if (opened) load();
  });
</script>

<Sheet
  class="rounded-t-2xl {opened ? '' : 'invisible'}"
  {opened}
  onBackdropClick={() => (opened = false)}
>
  <div class="p-4">
    <p class="font-bold text-lg text-gray-900 dark:text-white">展示する車両を選ぶ</p>
    <p class="text-xs text-gray-400 dark:text-gray-500 mt-0.5">
      ガレージ保管中の車両のみ選べます。
    </p>
  </div>
  <div class="max-h-96 overflow-y-auto no-scrollbar">
    {#if loading}
      <div class="flex flex-col items-center justify-center py-8 text-gray-400 dark:text-gray-500">
        <Preloader />
        <p class="mt-2 text-sm">検索中...</p>
      </div>
    {:else}
      <VehicleList
        {vehicles}
        emptyMessage="展示できる車両がありません（車・バイク・自転車のみ、ガレージ保管中に限ります）"
        onselect={(v) => !busy && onSelect(v)}
      />
    {/if}
  </div>
</Sheet>
