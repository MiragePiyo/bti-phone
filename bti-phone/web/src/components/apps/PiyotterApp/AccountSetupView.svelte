<script lang="ts">
  import { fetchNui } from "../../../utils/fetchNui";
  import { List, ListInput, BlockTitle } from "konsta/svelte";
  import type { PiyotterProfile } from "./types";

  // 初回起動時のアカウント作成画面。
  // ユーザー名・ID(小文字英数字・作成後変更不可)・アバターURLを設定してスタートする。

  interface Props {
    onCreated: (profile: PiyotterProfile) => void;
  }

  let { onCreated }: Props = $props();

  const MAX_USERNAME_LENGTH = 30;
  const MIN_ID_LENGTH = 3;
  const MAX_ID_LENGTH = 20;

  let username = $state("");
  let id = $state("");
  let avatarUrl = $state("");
  let creating = $state(false);
  let errorMsg = $state("");
  let avatarError = $state(false);

  let idValid = $derived(/^[a-z0-9]+$/.test(id) && id.length >= MIN_ID_LENGTH && id.length <= MAX_ID_LENGTH);
  let canSubmit = $derived(!creating && username.trim() !== "" && idValid);

  async function submit() {
    if (!canSubmit) return;
    creating = true;
    errorMsg = "";
    try {
      const res = await fetchNui<{ success: boolean; result?: PiyotterProfile | string }>(
        "createPiyotterAccount",
        {
          username: username.trim(),
          id,
          avatarUrl: avatarUrl.trim(),
        },
      );
      if (res.success && res.result && typeof res.result !== "string") {
        onCreated(res.result);
      } else {
        errorMsg = typeof res.result === "string" ? res.result : "アカウントの作成に失敗しました";
      }
    } catch (e) {
      console.error("Failed to create piyotter account:", e);
      errorMsg = "アカウントの作成に失敗しました";
    } finally {
      creating = false;
    }
  }
</script>

<div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-24">
  <div class="px-5 pt-6 pb-2 flex flex-col items-center">
    <div
      class="w-20 h-20 rounded-full bg-sky-500/10 text-sky-500 flex items-center justify-center font-bold text-2xl overflow-hidden"
    >
      {#if avatarUrl.trim() && !avatarError}
        <img
          src={avatarUrl.trim()}
          alt="アバタープレビュー"
          class="w-full h-full object-cover"
          onerror={() => (avatarError = true)}
        />
      {:else}
        <ion-icon name="person-outline" style="font-size: 36px;"></ion-icon>
      {/if}
    </div>
    <p class="mt-3 text-lg font-bold text-gray-900 dark:text-white">アカウントを作成</p>
    <p class="mt-1 text-xs text-gray-400 text-center">
      ぴよったーを始めるには、ユーザー名とIDを設定してください
    </p>
  </div>

  <BlockTitle class="uppercase">ユーザー名</BlockTitle>
  <List strong inset>
    <ListInput
      type="text"
      placeholder="ユーザー名（あとから変更できます）"
      bind:value={username}
      maxlength={MAX_USERNAME_LENGTH}
    />
  </List>

  <BlockTitle class="uppercase">ID</BlockTitle>
  <List strong inset>
    <ListInput
      type="text"
      placeholder="例: piyo123"
      bind:value={id}
      maxlength={MAX_ID_LENGTH}
      oninput={(e: Event) => {
        // 入力途中でも小文字英数字以外を弾く（大文字は小文字へ寄せる）
        const el = e.target as HTMLInputElement;
        id = el.value.toLowerCase().replace(/[^a-z0-9]/g, "");
      }}
    />
  </List>
  <div class="px-4 -mt-1 pb-1 text-xs {id !== '' && !idValid ? 'text-red-500' : 'text-gray-400'}">
    小文字の英数字{MIN_ID_LENGTH}〜{MAX_ID_LENGTH}文字。作成後は変更できません
  </div>

  <BlockTitle class="uppercase">アバターURL（任意）</BlockTitle>
  <List strong inset>
    <ListInput
      type="text"
      placeholder="https://example.com/image.png"
      bind:value={avatarUrl}
      oninput={() => (avatarError = false)}
    />
  </List>

  {#if errorMsg}
    <p class="px-5 pt-2 text-xs text-red-500 text-center">{errorMsg}</p>
  {/if}

  <div class="px-5 pt-4">
    <button
      class="w-full py-3 rounded-full text-sm font-semibold text-white bg-sky-500 disabled:opacity-40 focus:outline-none"
      onclick={submit}
      disabled={!canSubmit}
    >
      {creating ? "作成中..." : "はじめる"}
    </button>
  </div>
</div>
