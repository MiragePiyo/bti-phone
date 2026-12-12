<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { List, ListInput, BlockTitle } from "konsta/svelte";
  import type { PiyotterProfile } from "./types";

  interface Props {
    onDone: () => void;
    onCancel: () => void;
  }

  let { onDone, onCancel }: Props = $props();

  const MAX_USERNAME_LENGTH = 30;
  const MAX_BIO_LENGTH = 160;

  let loading = $state(true);
  let saving = $state(false);
  let id = $state("");
  let username = $state("");
  let avatarUrl = $state("");
  let bannerUrl = $state("");
  let bio = $state("");
  let idCopied = $state(false);

  async function load() {
    loading = true;
    try {
      const profile = await fetchNui<PiyotterProfile>("getPiyotterProfile");
      if (profile) {
        id = profile.id;
        username = profile.username;
        avatarUrl = profile.avatarUrl || "";
        bannerUrl = profile.bannerUrl || "";
        bio = profile.bio || "";
      }
    } catch (e) {
      console.error("Failed to load piyotter profile:", e);
    } finally {
      loading = false;
    }
  }

  load();

  let canSave = $derived(!saving && username.trim() !== "");

  async function copyId() {
    try {
      await navigator.clipboard.writeText(id);
      idCopied = true;
      setTimeout(() => (idCopied = false), 1500);
    } catch (e) {
      console.error("Failed to copy id:", e);
    }
  }

  async function save() {
    if (!canSave) return;
    saving = true;
    try {
      await fetchNui("updatePiyotterProfile", {
        username: username.trim(),
        avatarUrl: avatarUrl.trim(),
        bannerUrl: bannerUrl.trim(),
        bio: bio.trim(),
      });
      onDone();
    } catch (e) {
      console.error("Failed to update piyotter profile:", e);
    } finally {
      saving = false;
    }
  }
</script>

<div class="h-full overflow-hidden" style="transform: translateZ(0);">
<div class="h-full flex flex-col min-h-0 bg-white dark:bg-black">
  <div
    class="pt-12 pb-2 px-3 flex items-center justify-between sticky top-0 z-10 bg-white dark:bg-black border-b border-gray-100 dark:border-white/10"
  >
    <button
      class="h-9 px-1 flex items-center justify-center text-gray-900 dark:text-white focus:outline-none"
      onclick={onCancel}
      aria-label="キャンセル"
    >
      <span class="text-[15px] whitespace-nowrap">キャンセル</span>
    </button>
    <span class="text-[15px] font-semibold text-gray-900 dark:text-white">プロフィールを編集</span>
    <button
      class="px-4 py-1.5 rounded-full text-sm font-semibold text-white bg-sky-500 disabled:opacity-40 focus:outline-none"
      onclick={save}
      disabled={!canSave}
    >
      {saving ? "保存中..." : "保存"}
    </button>
  </div>

  <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
    {#if loading}
      <div class="flex items-center justify-center py-16">
        <div
          class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
        ></div>
      </div>
    {:else}
      <BlockTitle class="uppercase">ユーザーID</BlockTitle>
      <List strong inset>
        <ListInput label="固定・変更不可" type="text" value={id} readonly>
          {#snippet input()}
            <button
              class="text-xs text-sky-500 font-semibold whitespace-nowrap focus:outline-none"
              onclick={copyId}
            >
              {idCopied ? "コピー済み" : "コピー"}
            </button>
          {/snippet}
        </ListInput>
      </List>
      <div class="px-4 -mt-1 pb-1 text-xs text-gray-400 font-mono break-all">{id}</div>

      <BlockTitle class="uppercase">ユーザー名</BlockTitle>
      <List strong inset>
        <ListInput
          type="text"
          placeholder="ユーザー名"
          bind:value={username}
          maxlength={MAX_USERNAME_LENGTH}
        />
      </List>

      <BlockTitle class="uppercase">アバターURL</BlockTitle>
      <List strong inset>
        <ListInput
          type="text"
          placeholder="https://example.com/image.png"
          bind:value={avatarUrl}
        />
      </List>

      <BlockTitle class="uppercase">ヘッダー画像URL</BlockTitle>
      <List strong inset>
        <ListInput
          type="text"
          placeholder="https://example.com/header.png"
          bind:value={bannerUrl}
        />
      </List>

      <BlockTitle class="uppercase">bio</BlockTitle>
      <List strong inset>
        <ListInput
          type="textarea"
          placeholder="自己紹介"
          bind:value={bio}
          maxlength={MAX_BIO_LENGTH}
          inputClass="min-h-20!"
        />
      </List>
      <div class="px-4 pb-4 text-right text-xs text-gray-400">
        {Array.from(bio).length}/{MAX_BIO_LENGTH}
      </div>
    {/if}
  </div>
</div>
</div>
