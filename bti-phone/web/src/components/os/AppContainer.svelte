<script lang="ts">
  interface Props {
    children?: import("svelte").Snippet;
  }

  let { children }: Props = $props();
</script>

<div class="absolute inset-0 bg-transparent flex flex-col overflow-hidden z-10">
  {@render children?.()}
</div>
