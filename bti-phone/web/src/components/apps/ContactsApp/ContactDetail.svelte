<script lang="ts">
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Block,
    Button,
    List,
    ListItem,
  } from "konsta/svelte";
  import { t } from "../../../store/i18n";
  import { contactsState, type Contact } from "../../../store/contacts";
  import { fetchNui } from "../../../utils/fetchNui";
  import AirDropModal from "./AirDropModal.svelte";
  import { phoneState } from "../../../store/phone";

  let {
    contact = $bindable(),
    onBack,
  }: { contact: Contact; onBack: () => void } = $props();

  let showAirDrop = $state(false);
  let isDeleting = $state(false);
  let showDeleteConfirm = $state(false);
  let confirmTimeout: any = null;

  async function deleteContact() {
    if (isDeleting) return;
    if (!showDeleteConfirm) {
      showDeleteConfirm = true;
      confirmTimeout = setTimeout(() => {
        showDeleteConfirm = false;
      }, 3000);
      return;
    }

    if (confirmTimeout) clearTimeout(confirmTimeout);
    isDeleting = true;
    try {
      const res = await fetchNui("deleteContact", { id: contact.id });
      if (res && res.success) {
        contactsState.update((list) => list.filter((c) => c.id !== contact.id));
        onBack();
      } else {
        console.error("Failed to delete contact");
      }
    } catch (e) {
      console.error(e);
    } finally {
      isDeleting = false;
      showDeleteConfirm = false;
    }
  }

  function handleImageError() {
    contact = { ...contact, avatar: "" };
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <!-- ナビゲーションバー -->
  <Navbar title={$t("contactDetail")} class="pt-12 sticky pb-2">
    {#snippet left()}
      <NavbarBackLink text="戻る" onclick={onBack} />
    {/snippet}
  </Navbar>

  <!-- アバター表示部 -->
  <div class="mt-6 flex flex-col items-center">
    <div
      class="w-24 h-24 bg-blue-500/10 text-blue-500 dark:text-blue-400 rounded-full flex items-center justify-center font-bold text-4xl shadow-md border-2 border-white dark:border-gray-800 overflow-hidden relative"
    >
      {#if contact.avatar}
        <img
          src={contact.avatar}
          alt={contact.name}
          class="w-full h-full object-cover"
          onerror={handleImageError}
        />
      {:else}
        <span>{contact.name.charAt(0).toUpperCase()}</span>
      {/if}
    </div>
    <h2 class="text-xl font-bold mt-4 text-gray-900 dark:text-white">
      {contact.name}
    </h2>
  </div>

  <!-- アクションボタン群 (iOS風) -->
  <div class="flex items-center space-x-6 mt-6 w-full justify-center px-6">
    <!-- AirDropで共有 -->
    <Button
      clear
      class="flex flex-col items-center justify-center bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-white/5 shadow-sm rounded-2xl w-20 h-20 active:scale-[0.95] transition focus:outline-none"
      onclick={() => (showAirDrop = true)}
    >
      <div class="flex flex-col items-center">
        <ion-icon name="radio-outline" class="text-blue-500 text-2xl"
        ></ion-icon>
        <span
          class="text-[10px] text-gray-500 dark:text-gray-400 mt-2 font-medium"
          >AirDrop</span
        >
      </div>
    </Button>

    <!-- 削除 -->
    {#if !contact.isMyCard && contact.number !== $phoneState.ownNumber}
      {#if showDeleteConfirm}
        <Button
          clear
          class="flex flex-col items-center justify-center bg-red-500 border border-red-600 shadow-sm rounded-2xl w-20 h-20 active:scale-[0.95] transition focus:outline-none"
          onclick={deleteContact}
          disabled={isDeleting}
        >
          <div class="flex flex-col items-center">
            <ion-icon
              name="trash-outline"
              class="text-white text-2xl animate-pulse"
            ></ion-icon>
            <span class="text-[10px] text-white mt-2 font-semibold">
              本当に削除？
            </span>
          </div>
        </Button>
      {:else}
        <Button
          clear
          class="flex flex-col items-center justify-center bg-white dark:bg-[#1C1C1E] border border-gray-200 dark:border-white/5 shadow-sm rounded-2xl w-20 h-20 active:scale-[0.95] transition focus:outline-none"
          onclick={deleteContact}
          disabled={isDeleting}
        >
          <div class="flex flex-col items-center">
            <ion-icon name="trash-outline" class="text-red-500 text-2xl"
            ></ion-icon>
            <span
              class="text-[10px] text-gray-500 dark:text-gray-400 mt-2 font-medium"
            >
              {$t("delete")}
            </span>
          </div>
        </Button>
      {/if}
    {/if}
  </div>

  <!-- 詳細フィールド -->
  <div class="w-full mt-6">
    <List strong inset class="my-2">
      <ListItem title={$t("phoneNumber")} footer={contact.number} />
      {#if contact.avatar}
        <ListItem title={$t("avatarUrl")} footer={contact.avatar} />
      {/if}
    </List>
  </div>

  <!-- AirDropモーダル -->
  {#if showAirDrop}
    <AirDropModal {contact} onClose={() => (showAirDrop = false)} />
  {/if}
</Page>
