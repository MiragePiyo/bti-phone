<script lang="ts">
  import { run } from "svelte/legacy";

  import { contactsState, type Contact } from "../../../store/contacts";
  import { phoneState } from "../../../store/phone";
  import { t } from "../../../store/i18n";
  import ContactDetail from "./ContactDetail.svelte";
  import {
    Page,
    Navbar,
    Searchbar,
    List,
    ListItem,
    Block,
    BlockTitle,
  } from "konsta/svelte";

  let currentView: "list" | "detail" = $state("list");
  let selectedContact: Contact | null = $state(null);
  let searchWord = $state("");

  function goBack() {
    currentView = "list";
    selectedContact = null;
  }

  function openDetail(contact: Contact) {
    selectedContact = contact;
    currentView = "detail";
  }

  // 連絡先検索フィルタ
  let filteredContacts = $derived(
    $contactsState.filter((c) => {
      const word = searchWord.toLowerCase().trim();
      if (!word) return true;
      return c.name.toLowerCase().includes(word) || c.number.includes(word);
    }),
  );

  let myCardAvatarError = $state(false);

  run(() => {
    if ($phoneState.avatar) {
      myCardAvatarError = false;
    }
  });

  // マイカード（自身の連絡先情報）をオブジェクト化
  let myCardContact = $derived({
    name: $phoneState.ownName || $t("myCard"),
    number: $phoneState.ownNumber || "Unknown",
    avatar: myCardAvatarError ? "" : $phoneState.avatar || "",
    isMyCard: true,
  } as Contact);

  function handleMyCardImageError() {
    myCardAvatarError = true;
  }

  function handleContactImageError(contactId: number | undefined) {
    if (!contactId) return;
    contactsState.update((list) =>
      list.map((c) => (c.id === contactId ? { ...c, avatar: "" } : c)),
    );
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <div
    class="h-full flex flex-col min-h-0"
    class:hidden={currentView !== "list"}
  >
    <Navbar title={$t("contacts")} class="pt-12 sticky pb-2" />

    <!-- 検索バー -->
    <Searchbar
      placeholder={$t("searchContacts")}
      value={searchWord}
      onInput={(e) => (searchWord = e.target.value)}
      onClear={() => (searchWord = "")}
      disableButton={false}
      class="px-6"
    />

    <!-- リストコンテンツ -->
    <!-- マイカード (自分) -->
    {#if !searchWord}
      <BlockTitle class="relative uppercase">{$t("myCard")}</BlockTitle>
      <List strong inset>
        <ListItem
          title={myCardContact.name}
          link
          onclick={() => openDetail(myCardContact)}
        >
          {#snippet media()}
            <div
              class="w-12 h-12 bg-blue-500 text-white rounded-full flex items-center justify-center font-bold text-lg shadow-inner overflow-hidden relative flex-shrink-0"
            >
              {#if myCardContact.avatar}
                <img
                  src={myCardContact.avatar}
                  alt={myCardContact.name}
                  class="w-full h-full object-cover"
                  onerror={handleMyCardImageError}
                />
              {:else}
                <span>👤</span>
              {/if}
            </div>
          {/snippet}
          {#snippet subtitle()}
            <div
              class="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-mono"
            >
              {myCardContact.number}
            </div>
          {/snippet}
        </ListItem>
      </List>
    {/if}

    <!-- 連絡先一覧 -->
    <BlockTitle class="uppercase">{$t("contacts")}</BlockTitle>
    {#if filteredContacts.length === 0}
      <Block
        strong
        inset
        class="text-center py-8 text-gray-400 dark:text-gray-500 text-sm my-2"
      >
        {$t("noContacts")}
      </Block>
    {:else}
      <List strong inset>
        {#each filteredContacts as contact}
          <ListItem
            title={contact.name}
            link
            onclick={() => openDetail(contact)}
          >
            {#snippet media()}
              <div
                class="w-10 h-10 bg-blue-500/10 text-blue-500 dark:text-blue-400 rounded-full flex items-center justify-center font-bold text-base overflow-hidden relative flex-shrink-0"
              >
                {#if contact.avatar}
                  <img
                    src={contact.avatar}
                    alt={contact.name}
                    class="w-full h-full object-cover"
                    onerror={() => handleContactImageError(contact.id)}
                  />
                {:else}
                  <span>{contact.name.charAt(0).toUpperCase()}</span>
                {/if}
              </div>
            {/snippet}
            {#snippet subtitle()}
              <div
                class="text-xs text-gray-400 dark:text-gray-500 mt-0.5 font-mono truncate"
              >
                {contact.number}
              </div>
            {/snippet}
          </ListItem>
        {/each}
      </List>
    {/if}
  </div>

  {#if currentView === "detail" && selectedContact}
    <ContactDetail contact={selectedContact} onBack={goBack} />
  {/if}
</Page>
