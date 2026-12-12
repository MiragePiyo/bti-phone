<script lang="ts">
  import { phoneState } from "../../../store/phone";
  import { fetchNui } from "../../../utils/fetchNui";

  async function handleAvatarClick() {
    try {
      const res = await fetchNui<any>("changeAvatar");
      if (res && res.success && res.avatar) {
        phoneState.update((s) => ({ ...s, avatar: res.avatar }));
      }
    } catch (e) {
      console.warn("Failed to change avatar", e);
    }
  }

  function handleImageError(e: Event) {
    const img = e.target as HTMLImageElement;
    img.style.display = "none";
  }
</script>

<div class="mb-6 px-4">
  <div class="bg-white dark:bg-[#1C1C1E] rounded-xl overflow-hidden shadow-sm border border-gray-100 dark:border-gray-800 transition-colors">
    <button
      onclick={handleAvatarClick}
      class="flex items-center w-full p-3 gap-3 text-left hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors"
    >
      <!-- プロフィールアイコン -->
      <div class="w-14 h-14 bg-gray-100 dark:bg-gray-800 text-gray-400 dark:text-gray-500 rounded-full flex items-center justify-center overflow-hidden relative flex-shrink-0">
        {#if $phoneState.avatar}
          <img
            src={$phoneState.avatar}
            alt={$phoneState.ownName}
            class="w-full h-full object-cover z-10"
            onerror={handleImageError}
          />
        {/if}
        <ion-icon name="person-circle" style="font-size: 56px;" class="absolute inset-0 m-auto pointer-events-none"></ion-icon>
      </div>
      
      <!-- ユーザー情報 -->
      <div class="flex-1 min-w-0">
        <p class="text-lg font-semibold text-gray-900 dark:text-white truncate">
          {$phoneState.ownName || "Unknown"}
        </p>
        <p class="text-sm text-gray-500 dark:text-gray-400 font-mono truncate">
          {$phoneState.ownNumber || "No Number"}
        </p>
      </div>

      <!-- 矢印 -->
      <svg class="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7" />
      </svg>
    </button>
  </div>
</div>
