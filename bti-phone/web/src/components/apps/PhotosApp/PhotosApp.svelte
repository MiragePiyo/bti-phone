<script lang="ts">
  import { onMount } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import { useNuiEvent } from "../../../utils/useNuiEvent";
  import { parseServerDate } from "../../../utils/datetime";
  import { Page, Navbar, NavbarBackLink, Block, Button } from "konsta/svelte";

  interface Photo {
    id: number;
    url: string;
    location: string | null;
    created_at: string;
  }

  interface Video {
    id: number;
    url: string;
    location: string | null;
    duration: number | null;
    created_at: string;
  }

  // 写真・動画を種別付きで1つのタイムラインとして扱う
  type MediaItem = ({ type: "photo" } & Photo) | ({ type: "video" } & Video);

  let media: MediaItem[] = $state([]);
  let loading = $state(true);
  let currentView: "grid" | "view" = $state("grid");
  let viewingItem: MediaItem | null = $state(null);
  let deleting = $state(false);
  let copied = $state(false);

  async function loadMedia() {
    loading = true;
    try {
      const [photosRes, videosRes] = await Promise.all([
        fetchNui<Photo[]>("getPhotos"),
        fetchNui<Video[]>("getVideos"),
      ]);
      // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるためArray.isArrayで確実に配列化する
      const photos = Array.isArray(photosRes) ? photosRes : [];
      const videos = Array.isArray(videosRes) ? videosRes : [];

      media = [
        ...photos.map((p): MediaItem => ({ type: "photo", ...p })),
        ...videos.map((v): MediaItem => ({ type: "video", ...v })),
      ].sort((a, b) => (a.created_at < b.created_at ? 1 : a.created_at > b.created_at ? -1 : 0));
    } catch (e) {
      console.error("Failed to load media:", e);
    } finally {
      loading = false;
    }
  }

  onMount(loadMedia);

  // カメラアプリでの撮影完了後、写真アプリへ遷移してきた時に自動で再読込・先頭表示
  useNuiEvent<{ success: boolean }>("cameraDone", async (data) => {
    if (data.success) {
      await loadMedia();
      if (media.length > 0) openView(media[0]);
    }
  });

  function openView(item: MediaItem) {
    viewingItem = item;
    currentView = "view";
  }

  function backToGrid() {
    currentView = "grid";
    viewingItem = null;
  }

  // "YYYY-MM-DD HH:MM:SS"（サーバー時刻=UTC）をローカル時刻の表示用文字列に整形する
  function formatDate(dateStr: string): string {
    const date = parseServerDate(dateStr);
    if (isNaN(date.getTime())) return "";
    return `${date.getFullYear()}/${date.getMonth() + 1}/${date.getDate()} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }

  function formatDuration(sec: number | null): string {
    if (!sec) return "";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  }

  async function deleteCurrent() {
    if (!viewingItem || deleting) return;
    deleting = true;
    try {
      if (viewingItem.type === "video") {
        await fetchNui("deleteVideo", { id: viewingItem.id });
      } else {
        await fetchNui("deletePhoto", { id: viewingItem.id });
      }
    } catch (e) {
      console.error("Failed to delete media:", e);
    } finally {
      deleting = false;
      backToGrid();
      await loadMedia();
    }
  }

  function copyLink() {
    if (!viewingItem || copied) return;
    const url = viewingItem.url;
    let success = false;

    // 1. 同期的な execCommand を先に試みる（ユーザーインタラクションのコンテキストを維持するため）
    try {
      const textArea = document.createElement("textarea");
      textArea.value = url;
      textArea.style.position = "fixed";
      textArea.style.left = "-9999px";
      textArea.style.top = "-9999px";
      document.body.appendChild(textArea);
      textArea.focus();
      textArea.select();
      success = document.execCommand("copy");
      textArea.remove();
    } catch (err) {
      console.warn("execCommand copy failed:", err);
    }

    if (success) {
      copied = true;
      setTimeout(() => {
        copied = false;
      }, 2000);
    } else {
      // 2. execCommand が失敗した場合のみ、navigator.clipboard を試す
      if (navigator.clipboard) {
        navigator.clipboard
          .writeText(url)
          .then(() => {
            copied = true;
            setTimeout(() => {
              copied = false;
            }, 2000);
          })
          .catch((err) => {
            console.error("Failed to copy url:", err);
          });
      } else {
        console.error("Failed to copy url: No clipboard method worked");
      }
    }
  }
</script>

<Page class="bg-[#F2F2F7] dark:bg-black text-gray-900 dark:text-white ">
  <!-- グリッドビュー -->
  <div class="h-full flex flex-col min-h-0 " class:hidden={currentView !== "grid"} >
    <Navbar title="写真" class="pt-12 sticky pb-2" />

    <div class="flex-1 overflow-y-auto min-h-0 no-scrollbar">
      {#if loading}
        <div class="flex items-center justify-center py-16">
          <div
            class="w-8 h-8 border-4 border-gray-400 border-t-transparent rounded-full animate-spin"
          ></div>
        </div>
      {:else if media.length === 0}
        <Block
          strong
          inset
          class="text-center py-10 text-gray-400 dark:text-gray-500 text-sm my-4"
        >
          <ion-icon name="images-outline" style="font-size: 44px;"></ion-icon>
          <p class="mt-2">写真・動画がありません</p>
        </Block>
      {:else}
        <div class="grid grid-cols-3 gap-1 px-1 pt-1">
          {#each media as item (`${item.type}-${item.id}`)}
            <button
              onclick={() => openView(item)}
              class="relative aspect-square overflow-hidden bg-gray-200 dark:bg-neutral-800"
            >
              {#if item.type === "video"}
                <!-- svelte-ignore a11y_media_has_caption -->
                <video src={item.url} class="w-full h-full object-cover" muted preload="metadata"
                ></video>
                <div class="absolute inset-0 flex items-center justify-center bg-black/10">
                  <ion-icon
                    name="play-circle"
                    class="text-white drop-shadow"
                    style="font-size: 28px;"
                  ></ion-icon>
                </div>
                {#if item.duration}
                  <span
                    class="absolute bottom-1 right-1 text-2xs text-white bg-black/50 rounded px-1"
                    >{formatDuration(item.duration)}</span
                  >
                {/if}
              {:else}
                <img
                  src={item.url}
                  alt={item.location || "写真"}
                  class="w-full h-full object-cover"
                />
              {/if}
            </button>
          {/each}
        </div>
      {/if}
    </div>
  </div>

  <!-- 全画面ビューア -->
  {#if currentView === "view" && viewingItem}
    <div class="h-full flex flex-col min-h-0 bg-white dark:bg-black">
      <Navbar
        class="pt-12 sticky pb-2"
        colors={{ textIos: "text-white", textMaterial: "text-white" }}
      >
        {#snippet left()}
          <NavbarBackLink text="写真" onclick={backToGrid} />
        {/snippet}
      </Navbar>

      <div class="flex-1 flex items-center justify-center min-h-0 px-2">
        {#if viewingItem.type === "video"}
          <!-- svelte-ignore a11y_media_has_caption -->
          <video
            src={viewingItem.url}
            controls
            autoplay
            class="max-w-full max-h-full object-contain rounded-lg"
          ></video>
        {:else}
          <img
            src={viewingItem.url}
            alt={viewingItem.location || "写真"}
            class="max-w-full max-h-full object-contain rounded-lg"
          />
        {/if}
      </div>

      <div class="px-5 pb-6 pt-2 text-center">
        <p class="text-white text-sm">{viewingItem.location || ""}</p>
        <p class="text-white/50 text-xs mt-1">{formatDate(viewingItem.created_at)}</p>

        <Button
          large
          rounded
          class={copied
            ? "w-full bg-linear-to-r from-emerald-500 to-green-600 hover:from-emerald-400 hover:to-green-500 text-white font-bold shadow-md transition-all duration-300"
            : "w-full bg-linear-to-r from-blue-500 to-indigo-600 hover:from-blue-400 hover:to-indigo-500 text-white font-bold shadow-md transition-all duration-300"
          }
          onclick={copyLink}
        >
          <div class="flex items-center justify-center space-x-1.5 py-1">
            <ion-icon name={copied ? "checkmark-circle" : "link"} style="font-size: 18px;"></ion-icon>
            <span>{copied ? "コピーしました！" : "リンクをコピー"}</span>
          </div>
        </Button>

        <Button
          large
          rounded
          onclick={deleteCurrent}
          disabled={deleting}
          class="mt-3 w-full bg-red-500/10 hover:bg-red-500/20 active:bg-red-500/30 text-red-400 font-semibold flex items-center justify-center gap-2 disabled:opacity-50"
        >
          <div class="flex items-center justify-center space-x-1.5 py-1">
            <ion-icon name="trash-outline" style="font-size: 18px;"></ion-icon>
            <span>この{viewingItem.type === "video" ? "動画" : "写真"}を削除</span>
          </div>
        </Button>
      </div>
    </div>
  {/if}
</Page>
