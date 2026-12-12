<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { parseServerDate } from "../../../utils/datetime";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    Searchbar,
    List,
    ListItem,
    Block,
    BlockTitle,
  } from "konsta/svelte";

  interface Note {
    id: number;
    title: string;
    content: string;
    // oxmysqlはTINYINT(1)カラムをLua側でboolean(true/false)へ自動変換して返すため、
    // number(1/0)ではなくboolean相当の値が入る。真偽値として扱うこと。
    pinned: number | boolean;
    updated_at: string;
  }

  let notes: Note[] = $state([]);
  let loading = $state(true);
  let searchWord = $state("");

  let currentView: "list" | "edit" = $state("list");
  // 編集中のメモ（id が無ければ新規）
  let editId: number | null = $state(null);
  let editTitle = $state("");
  let editContent = $state("");
  let editPinned = $state(false);
  let saving = $state(false);

  async function loadNotes() {
    loading = true;
    try {
      const res = await fetchNui<Note[]>("getNotes");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      notes = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load notes:", e);
    } finally {
      loading = false;
    }
  }

  onMount(loadNotes);

  let filteredNotes = $derived(
    notes.filter((n) => {
      const w = searchWord.toLowerCase().trim();
      if (!w) return true;
      return (
        (n.title || "").toLowerCase().includes(w) ||
        (n.content || "").toLowerCase().includes(w)
      );
    }),
  );

  function previewOf(content: string): string {
    const firstLine = (content || "").split("\n").find((l) => l.trim() !== "");
    return firstLine ? firstLine.trim() : "追加のテキストなし";
  }

  // "YYYY-MM-DD HH:MM"（サーバー時刻=UTC）をローカル時刻の表示用文字列に整形する
  function formatUpdatedAt(dateStr: string): string {
    const date = parseServerDate(dateStr);
    if (isNaN(date.getTime())) return "";
    return `${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  function openNew() {
    editId = null;
    editTitle = "";
    editContent = "";
    editPinned = false;
    currentView = "edit";
  }

  function openEdit(note: Note) {
    editId = note.id;
    editTitle = note.title;
    editContent = note.content;
    editPinned = !!note.pinned;
    currentView = "edit";
  }

  // 戻る＝自動保存（iOSメモ風）
  async function saveAndBack() {
    if (saving) return;
    saving = true;
    const title = editTitle.trim();
    const content = editContent.trim();
    try {
      if (editId) {
        if (!title && !content) {
          await fetchNui("deleteNote", { id: editId });
        } else {
          await fetchNui("updateNote", {
            id: editId,
            title: editTitle,
            content: editContent,
          });
        }
      } else if (title || content) {
        await fetchNui("createNote", {
          title: editTitle,
          content: editContent,
        });
      }
    } catch (e) {
      console.error("Failed to save note:", e);
    } finally {
      saving = false;
      currentView = "list";
      await loadNotes();
    }
  }

  async function deleteCurrent() {
    if (editId) {
      try {
        await fetchNui("deleteNote", { id: editId });
      } catch (e) {
        console.error("Failed to delete note:", e);
      }
    }
    currentView = "list";
    await loadNotes();
  }

  async function togglePin() {
    editPinned = !editPinned;
    if (editId) {
      try {
        await fetchNui("toggleNotePin", { id: editId });
      } catch (e) {
        console.error("Failed to toggle pin:", e);
      }
    }
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <!-- 一覧ビュー -->
  <div class="h-full flex flex-col min-h-0" class:hidden={currentView !== "list"}>
    <Navbar title="メモ" class="pt-12 sticky pb-2">
      {#snippet right()}
        <button
          onclick={openNew}
          class="text-yellow-500 hover:text-yellow-600 focus:outline-none flex items-center justify-center p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5"
          aria-label="メモを追加"
        >
          <ion-icon name="create-outline" style="font-size: 24px;"></ion-icon>
        </button>
      {/snippet}
    </Navbar>

    <Searchbar
      placeholder="メモを検索"
      value={searchWord}
      onInput={(e) => (searchWord = e.target.value)}
      onClear={() => (searchWord = "")}
      disableButton={false}
      class="px-6"
    />

    <div class="flex-1 overflow-y-auto no-scrollbar min-h-0">
      {#if loading}
        <div class="flex items-center justify-center py-16">
          <div
            class="w-8 h-8 border-4 border-yellow-500 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else if filteredNotes.length === 0}
        <Block
          strong
          inset
          class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4"
        >
          <ion-icon name="document-text-outline" style="font-size: 44px;"
          ></ion-icon>
          <p class="mt-2">{searchWord ? "見つかりませんでした" : "メモがありません"}</p>
        </Block>
      {:else}
        <BlockTitle class="uppercase"
          >{filteredNotes.length}件のメモ</BlockTitle
        >
        <List strong inset>
          {#each filteredNotes as note (note.id)}
            <ListItem link onclick={() => openEdit(note)}>
              {#snippet title()}
                <div class="flex items-center gap-1.5 font-semibold truncate">
                  {#if note.pinned}
                    <ion-icon
                      name="pin"
                      class="text-yellow-500 text-sm shrink-0"
                    ></ion-icon>
                  {/if}
                  <span class="truncate">{note.title || "新規メモ"}</span>
                </div>
              {/snippet}
              {#snippet subtitle()}
                <div
                  class="text-xs text-gray-400 dark:text-gray-500 mt-0.5 truncate"
                >
                  <span class="text-gray-500 dark:text-gray-400"
                    >{formatUpdatedAt(note.updated_at)}</span
                  >
                  &nbsp;{previewOf(note.content)}
                </div>
              {/snippet}
            </ListItem>
          {/each}
        </List>
      {/if}
    </div>
  </div>

  <!-- 編集ビュー -->
  {#if currentView === "edit"}
    <div class="h-full flex flex-col min-h-0">
      <Navbar class="pt-12 sticky pb-2">
        {#snippet left()}
          <NavbarBackLink text="メモ" onclick={saveAndBack} />
        {/snippet}
        {#snippet right()}
          <button
            onclick={togglePin}
            class="focus:outline-none flex items-center justify-center p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5 {editPinned
              ? 'text-yellow-500'
              : 'text-gray-400'}"
            aria-label="ピン留め"
          >
            <ion-icon
              name={editPinned ? "pin" : "pin-outline"}
              style="font-size: 22px;"
            ></ion-icon>
          </button>
        {/snippet}
      </Navbar>

      <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 px-5 pt-2 pb-6">
        <input
          type="text"
          bind:value={editTitle}
          placeholder="タイトル"
          class="w-full bg-transparent text-2xl font-bold placeholder-gray-300 dark:placeholder-gray-600 focus:outline-none mb-2"
        />
        <textarea
          bind:value={editContent}
          placeholder="ここにメモを入力..."
          class="w-full min-h-[50vh] bg-transparent text-base leading-relaxed placeholder-gray-300 dark:placeholder-gray-600 focus:outline-none resize-none no-scrollbar"
        ></textarea>

        {#if editId}
          <button
            onclick={deleteCurrent}
            class="mt-4 w-full py-3 rounded-xl bg-red-500/10 text-red-500 font-semibold flex items-center justify-center gap-2 active:bg-red-500/20"
          >
            <ion-icon name="trash-outline" style="font-size: 18px;"></ion-icon>
            このメモを削除
          </button>
        {/if}
      </div>
    </div>
  {/if}
</Page>
