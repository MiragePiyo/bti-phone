<script lang="ts">
  import DmChatList from "./DmChatList.svelte";
  import type { PiyotterDmConversation } from "./types";

  // DMチャット画面(DmChatView)はTweetDetailと同様、PiyotterApp側でタブUIより
  // 優先して表示される（dmActiveConversation）。このタブには一覧のみを表示する。
  interface Props {
    onOpenChat: (conv: PiyotterDmConversation) => void;
  }

  let { onOpenChat }: Props = $props();
</script>

<DmChatList {onOpenChat} />
