<script lang="ts">
  import { phoneState } from "../../store/phone";
  import { playClickSound } from "../../utils/audio";

  interface Props {
    appId: string;
    name: string;
    iconClass: string; // 例: 'bg-gray-200' または特定の画像など
    children?: import('svelte').Snippet;
  }

  let {
    appId,
    name,
    iconClass,
    children
  }: Props = $props();

  function launchApp() {
    playClickSound();
    phoneState.update((state) => ({ ...state, activeApp: appId }));
  }

  let isDark = $derived($phoneState.wallpaperTheme === 'dark');
  let textColor = $derived(isDark ? '#ffffff' : '#000000');
</script>

<button
  class="flex flex-col items-center justify-center space-y-1 focus:outline-none group"
  onclick={launchApp}
>
  <div
    class="w-14 h-14 rounded-2xl shadow-sm flex items-center justify-center transition-transform transform group-active:scale-95 {iconClass}"
  >
    {@render children?.()}
  </div>
  <span class="text-xs font-medium drop-shadow-sm transition-colors duration-300" style="color: {textColor};"
    >{name}</span
  >
</button>
