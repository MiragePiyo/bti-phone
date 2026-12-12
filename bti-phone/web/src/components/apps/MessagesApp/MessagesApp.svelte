<script lang="ts">
  import { Page } from "konsta/svelte";
  import ChatList from "./ChatList.svelte";
  import ChatView from "./ChatView.svelte";
  import NewChat from "./NewChat.svelte";
  import type { Conversation } from "./types";

  type View = "list" | "chat" | "new";

  let view = $state<View>("list");
  let activeConversation = $state<Conversation | null>(null);

  function openChat(conv: Conversation) {
    activeConversation = conv;
    view = "chat";
  }

  function backToList() {
    activeConversation = null;
    view = "list";
  }
</script>

<Page class="bg-white dark:bg-black text-gray-900 dark:text-white">
  {#if view === "chat" && activeConversation}
    <ChatView conversation={activeConversation} onBack={backToList} />
  {:else if view === "new"}
    <NewChat onStarted={openChat} onBack={backToList} />
  {:else}
    <ChatList onOpenChat={openChat} onNewChat={() => (view = "new")} />
  {/if}
</Page>
