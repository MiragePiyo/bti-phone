<script lang="ts">
  import { Dialog, DialogButton } from "konsta/svelte";

  interface Props {
    opened: boolean;
    onConfirm: () => void;
    onCancel: () => void;
  }

  let { opened, onConfirm, onCancel }: Props = $props();
</script>

<!--
  konsta 5.2.0 の Dialog は title を文字列で渡すと printText() を呼ぶが、そのインポートが
  コンポーネント側で漏れておりランタイムエラーになる。title をスニペットで渡すと
  {@render title?.()} 経由になりこの不具合を回避できるため、あえてスニペットで渡す。
-->
<Dialog {opened} onBackdropClick={onCancel}>
  {#snippet title()}この投稿を削除しますか？{/snippet}
  {#snippet buttons()}
    <DialogButton onClick={onCancel}>キャンセル</DialogButton>
    <DialogButton class="text-red-500" onClick={onConfirm}>削除</DialogButton>
  {/snippet}
</Dialog>
