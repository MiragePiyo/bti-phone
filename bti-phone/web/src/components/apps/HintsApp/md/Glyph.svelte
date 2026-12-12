<script lang="ts">
  import { hintIcon } from "@hints/icons";

  let { name, class: cls = "w-5 h-5" }: { name: string; class?: string } = $props();
</script>

<svg class={cls} viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
  {#each hintIcon(name) as d}<path {d} />{/each}
</svg>
