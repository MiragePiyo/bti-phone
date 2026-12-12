<script lang="ts">
  import { Navbar, NavbarBackLink, Block } from "konsta/svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { contactsState, type Contact } from "../../../store/contacts";
  import type { Conversation } from "./types";

  interface Props {
    onStarted: (conv: Conversation) => void;
    onBack: () => void;
  }

  let { onStarted, onBack }: Props = $props();

  type Mode = "dm" | "group";
  let mode = $state<Mode>("dm");

  let busy = $state(false);
  let errorMsg = $state("");

  // グループ作成用
  let groupName = $state("");
  let selectedNumbers = $state<string[]>([]);

  let canCreateGroup = $derived(!busy && groupName.trim() !== "" && selectedNumbers.length > 0);

  async function startDM(contact: Contact) {
    if (busy) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; result?: Conversation | string }>("startDM", {
        number: contact.number,
      });
      if (res.success && typeof res.result === "object") {
        onStarted(res.result);
      } else {
        errorMsg = typeof res.result === "string" ? res.result : "会話を開始できませんでした";
      }
    } catch (e) {
      console.error("Failed to start DM:", e);
      errorMsg = "会話を開始できませんでした";
    } finally {
      busy = false;
    }
  }

  function toggleMember(number: string) {
    selectedNumbers = selectedNumbers.includes(number)
      ? selectedNumbers.filter((n) => n !== number)
      : [...selectedNumbers, number];
  }

  async function createGroup() {
    if (!canCreateGroup) return;
    busy = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; result?: Conversation | string }>(
        "createGroupChat",
        { name: groupName.trim(), numbers: selectedNumbers },
      );
      if (res.success && typeof res.result === "object") {
        onStarted(res.result);
      } else {
        errorMsg = typeof res.result === "string" ? res.result : "グループを作成できませんでした";
      }
    } catch (e) {
      console.error("Failed to create group:", e);
      errorMsg = "グループを作成できませんでした";
    } finally {
      busy = false;
    }
  }
</script>

{#snippet contactAvatar(contact: Contact)}
  <div
    class="w-10 h-10 rounded-full bg-blue-500/15 text-blue-500 flex items-center justify-center font-bold text-sm overflow-hidden flex-shrink-0"
  >
    {#if contact.avatar}
      <img src={contact.avatar} alt={contact.name} class="w-full h-full object-cover" />
    {:else}
      <span>{contact.name.charAt(0)}</span>
    {/if}
  </div>
{/snippet}

<div class="h-full flex flex-col min-h-0">
  <Navbar title={mode === "dm" ? "新規メッセージ" : "新しいグループ"} class="pt-12 sticky pb-2">
    {#snippet left()}
      <NavbarBackLink
        text={mode === "dm" ? "戻る" : "キャンセル"}
        onclick={() => (mode === "dm" ? onBack() : (mode = "dm"))}
      />
    {/snippet}
    {#snippet right()}
      {#if mode === "group"}
        <button
          class="mr-2 px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-brand-primary disabled:opacity-40"
          onclick={createGroup}
          disabled={!canCreateGroup}
        >
          {busy ? "作成中..." : "作成"}
        </button>
      {/if}
    {/snippet}
  </Navbar>

  <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 px-4 pb-8">
    {#if errorMsg}
      <p class="text-xs text-red-500 py-2 text-center">{errorMsg}</p>
    {/if}

    {#if mode === "dm"}
      <!-- グループ作成への入口 -->
      <button
        class="w-full flex items-center gap-3 py-2.5 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
        onclick={() => {
          mode = "group";
          errorMsg = "";
        }}
      >
        <div
          class="w-10 h-10 rounded-full bg-indigo-500/15 text-indigo-500 flex items-center justify-center flex-shrink-0"
        >
          <ion-icon name="people" style="font-size: 20px;"></ion-icon>
        </div>
        <span class="font-semibold text-[15px] text-brand-primary">新しいグループを作成</span>
      </button>

      <p class="text-xs text-gray-400 dark:text-gray-500 mt-3 mb-1">連絡先</p>
      {#if $contactsState.length === 0}
        <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
          連絡先がありません。先に連絡先アプリで追加してください。
        </Block>
      {:else}
        {#each $contactsState as contact (contact.number)}
          <button
            class="w-full flex items-center gap-3 py-2.5 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left disabled:opacity-50"
            onclick={() => startDM(contact)}
            disabled={busy}
          >
            {@render contactAvatar(contact)}
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-[15px] truncate">{contact.name}</p>
              <p class="text-xs text-gray-400 truncate">{contact.number}</p>
            </div>
          </button>
        {/each}
      {/if}
    {:else}
      <!-- グループ名 -->
      <input
        type="text"
        bind:value={groupName}
        placeholder="グループ名"
        maxlength="50"
        class="w-full mt-2 px-3 py-2.5 rounded-xl bg-gray-100 dark:bg-neutral-800 text-[15px] text-gray-900 dark:text-white placeholder-gray-400 focus:outline-none"
      />

      <p class="text-xs text-gray-400 dark:text-gray-500 mt-4 mb-1">
        メンバーを選択（{selectedNumbers.length}人選択中）
      </p>
      {#if $contactsState.length === 0}
        <Block strong inset class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm">
          連絡先がありません。先に連絡先アプリで追加してください。
        </Block>
      {:else}
        {#each $contactsState as contact (contact.number)}
          {@const selected = selectedNumbers.includes(contact.number)}
          <button
            class="w-full flex items-center gap-3 py-2.5 rounded-xl active:bg-gray-100 dark:active:bg-white/5 text-left"
            onclick={() => toggleMember(contact.number)}
          >
            {@render contactAvatar(contact)}
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-[15px] truncate">{contact.name}</p>
              <p class="text-xs text-gray-400 truncate">{contact.number}</p>
            </div>
            <ion-icon
              name={selected ? "checkmark-circle" : "ellipse-outline"}
              class={selected ? "text-brand-primary" : "text-gray-300 dark:text-gray-600"}
              style="font-size: 22px;"
            ></ion-icon>
          </button>
        {/each}
      {/if}
    {/if}
  </div>
</div>
