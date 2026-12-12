<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import {
    Page,
    Navbar,
    NavbarBackLink,
    List,
    ListItem,
    ListInput,
    Block,
    BlockTitle,
  } from "konsta/svelte";

  interface Reminder {
    id: number;
    title: string;
    notes: string;
    // oxmysqlはTINYINT(1)カラムをLua側でboolean(true/false)へ自動変換して返すため、
    // number(1/0)ではなくboolean相当の値が入る。真偽値として扱うこと。
    is_completed: number | boolean;
    remind_at: string; // 'YYYY-MM-DDTHH:MM'
  }

  let reminders: Reminder[] = $state([]);
  let loading = $state(true);

  let currentView: "list" | "edit" = $state("list");
  let editId: number | null = $state(null);
  let editTitle = $state("");
  let editNotes = $state("");
  let editRemindAt = $state("");
  let errorMsg = $state("");
  let saving = $state(false);

  async function loadReminders() {
    loading = true;
    try {
      const res = await fetchNui<Reminder[]>("getReminders");
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      reminders = Array.isArray(res) ? res : [];
    } catch (e) {
      console.error("Failed to load reminders:", e);
    } finally {
      loading = false;
    }
  }

  onMount(loadReminders);

  let incomplete = $derived(reminders.filter((r) => !r.is_completed));
  let completed = $derived(reminders.filter((r) => !!r.is_completed));

  function isOverdue(r: Reminder): boolean {
    if (r.is_completed || !r.remind_at) return false;
    return new Date(r.remind_at).getTime() < Date.now();
  }

  function pad(n: number): string {
    return n < 10 ? "0" + n : String(n);
  }

  function toLocalInput(date: Date): string {
    return (
      `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
      `T${pad(date.getHours())}:${pad(date.getMinutes())}`
    );
  }

  // 表示用に日時を整形（今日/明日/M月D日 + 時刻）
  function formatRemindAt(value: string): string {
    if (!value) return "";
    const d = new Date(value);
    if (isNaN(d.getTime())) return value;
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const target = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.round(
      (target.getTime() - today.getTime()) / 86400000,
    );
    const time = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
    let day: string;
    if (diffDays === 0) day = "今日";
    else if (diffDays === 1) day = "明日";
    else if (diffDays === -1) day = "昨日";
    else day = `${d.getMonth() + 1}月${d.getDate()}日`;
    return `${day} ${time}`;
  }

  function openNew() {
    editId = null;
    editTitle = "";
    editNotes = "";
    editRemindAt = toLocalInput(new Date(Date.now() + 60 * 60 * 1000)); // 1時間後
    errorMsg = "";
    currentView = "edit";
  }

  function openEdit(r: Reminder) {
    editId = r.id;
    editTitle = r.title;
    editNotes = r.notes || "";
    editRemindAt = r.remind_at || "";
    errorMsg = "";
    currentView = "edit";
  }

  function backToList() {
    currentView = "list";
  }

  async function save() {
    if (saving) return;
    errorMsg = "";
    if (!editTitle.trim()) {
      errorMsg = "タイトルを入力してください";
      return;
    }
    if (!editRemindAt) {
      errorMsg = "日時を入力してください";
      return;
    }

    saving = true;
    const payload = {
      id: editId,
      title: editTitle,
      notes: editNotes,
      remindAt: editRemindAt,
    };
    try {
      const event = editId ? "updateReminder" : "createReminder";
      const res = await fetchNui<{ success: boolean; result?: any }>(
        event,
        payload,
      );
      if (res && res.success) {
        currentView = "list";
        await loadReminders();
      } else {
        errorMsg =
          (res && (res as any).result) || "保存に失敗しました";
      }
    } catch (e) {
      console.error("Failed to save reminder:", e);
      errorMsg = "通信に失敗しました";
    } finally {
      saving = false;
    }
  }

  async function toggleComplete(r: Reminder) {
    try {
      await fetchNui("toggleReminderComplete", { id: r.id });
      await loadReminders();
    } catch (e) {
      console.error("Failed to toggle reminder:", e);
    }
  }

  async function deleteCurrent() {
    if (editId) {
      try {
        await fetchNui("deleteReminder", { id: editId });
      } catch (e) {
        console.error("Failed to delete reminder:", e);
      }
    }
    currentView = "list";
    await loadReminders();
  }
</script>

<Page
  class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <!-- 一覧ビュー -->
  <div class="h-full flex flex-col min-h-0" class:hidden={currentView !== "list"}>
    <Navbar title="リマインダ" class="pt-12 sticky pb-2">
      {#snippet right()}
        <button
          onclick={openNew}
          class="text-orange-500 hover:text-orange-600 focus:outline-none flex items-center justify-center p-2.5 rounded-full hover:bg-gray-100 dark:hover:bg-white/5"
          aria-label="リマインダを追加"
        >
          <ion-icon name="add-outline" style="font-size: 26px;"></ion-icon>
        </button>
      {/snippet}
    </Navbar>

    <div class="flex-1 overflow-y-auto no-scrollbar min-h-0 pb-6">
      {#if loading}
        <div class="flex items-center justify-center py-16">
          <div
            class="w-8 h-8 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else if reminders.length === 0}
        <Block
          strong
          inset
          class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4"
        >
          <ion-icon name="alarm-outline" style="font-size: 44px;"></ion-icon>
          <p class="mt-2">リマインダはありません</p>
        </Block>
      {:else}
        {#if incomplete.length > 0}
          <BlockTitle class="uppercase">未完了</BlockTitle>
          <List strong inset>
            {#each incomplete as r (r.id)}
              <ListItem link onclick={() => openEdit(r)}>
                {#snippet media()}
                  <button
                    onclick={(e) => {
                      e.stopPropagation();
                      toggleComplete(r);
                    }}
                    class="w-6 h-6 rounded-full border-2 border-gray-300 dark:border-gray-500 flex items-center justify-center shrink-0 active:bg-gray-100 dark:active:bg-white/10"
                    aria-label="完了にする"
                  ></button>
                {/snippet}
                {#snippet title()}
                  <span class="font-medium">{r.title}</span>
                {/snippet}
                {#snippet subtitle()}
                  <div
                    class="text-xs mt-0.5 flex items-center gap-1 {isOverdue(r)
                      ? 'text-red-500'
                      : 'text-gray-400 dark:text-gray-500'}"
                  >
                    <ion-icon name="alarm-outline" style="font-size: 13px;"
                    ></ion-icon>
                    {formatRemindAt(r.remind_at)}
                    {#if isOverdue(r)}<span class="font-semibold">・期限切れ</span
                      >{/if}
                  </div>
                {/snippet}
              </ListItem>
            {/each}
          </List>
        {/if}

        {#if completed.length > 0}
          <BlockTitle class="uppercase">完了</BlockTitle>
          <List strong inset>
            {#each completed as r (r.id)}
              <ListItem link onclick={() => openEdit(r)}>
                {#snippet media()}
                  <button
                    onclick={(e) => {
                      e.stopPropagation();
                      toggleComplete(r);
                    }}
                    class="w-6 h-6 rounded-full bg-orange-500 flex items-center justify-center shrink-0 active:brightness-110"
                    aria-label="未完了に戻す"
                  >
                    <ion-icon
                      name="checkmark"
                      class="text-white"
                      style="font-size: 15px;"
                    ></ion-icon>
                  </button>
                {/snippet}
                {#snippet title()}
                  <span class="line-through text-gray-400 dark:text-gray-500"
                    >{r.title}</span
                  >
                {/snippet}
                {#snippet subtitle()}
                  <div
                    class="text-xs mt-0.5 text-gray-300 dark:text-gray-600 flex items-center gap-1"
                  >
                    <ion-icon name="alarm-outline" style="font-size: 13px;"
                    ></ion-icon>
                    {formatRemindAt(r.remind_at)}
                  </div>
                {/snippet}
              </ListItem>
            {/each}
          </List>
        {/if}
      {/if}
    </div>
  </div>

  <!-- 編集ビュー -->
  {#if currentView === "edit"}
    <div class="h-full flex flex-col min-h-0">
      <Navbar title={editId ? "詳細" : "新規リマインダ"} class="pt-12 sticky pb-2">
        {#snippet left()}
          <NavbarBackLink text="キャンセル" onclick={backToList} />
        {/snippet}
        {#snippet right()}
          <button
            onclick={save}
            disabled={saving}
            class="text-orange-500 font-semibold focus:outline-none px-4 py-1.5 rounded-lg  disabled:opacity-50"
          >
            {saving ? "保存中" : "追加"}
          </button>
        {/snippet}
      </Navbar>

      <div class="flex-1 overflow-y-auto no-scrollbar min-h-0">
        {#if errorMsg}
          <Block
            strong
            inset
            class="my-3 text-sm text-red-500 bg-red-50 dark:bg-red-500/10"
          >
            {errorMsg}
          </Block>
        {/if}

        <List strong inset >
          <ListInput
            label="タイトル"
            type="text"
            placeholder="リマインダの内容"
            inputClass="no-scrollbar"
            bind:value={editTitle}
          />
          <ListInput
            label="メモ"
            type="textarea"
            placeholder="補足（任意）"
            bind:value={editNotes}
            inputClass="!h-20 resize-none no-scrollbar"
          />
          <ListInput
            label="日時"
            type="datetime-local"
            bind:value={editRemindAt}
          />
        </List>

        {#if editId}
          <Block inset class="my-4">
            <button
              onclick={deleteCurrent}
              class="w-full py-3 rounded-xl bg-red-500/10 text-red-500 font-semibold flex items-center justify-center gap-2 active:bg-red-500/20"
            >
              <ion-icon name="trash-outline" style="font-size: 18px;"></ion-icon>
              リマインダを削除
            </button>
          </Block>
        {/if}
      </div>
    </div>
  {/if}
</Page>
