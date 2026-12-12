<script lang="ts">
  import { preventDefault } from "svelte/legacy";

  import { onMount, onDestroy } from "svelte";
  import { fetchNui } from "../../../utils/fetchNui";
  import YouTubePlayer from "./YouTubePlayer.svelte";
  import { Page, Button} from "konsta/svelte";
  import youtubeBlack from "@assets/youtube_black.svg";
  import youtubeWhite from "@assets/youtube_white.svg";

  let videoUrl = $state("");
  let currentVideoId: string | null = $state(null);
  let currentVideoTitle = $state("");
  let currentVideoAuthor = $state("");
  let isLoadingVideoInfo = $state(false);
  let isSpeakerActive = $state(false);
  let errorMessage = $state("");
  let localCurrentTime = $state(0);
  let lastLocalCurrentTime = 0;
  let iframeStartTime = $state(0);
  let lastPlayerState = -1;

  async function fetchVideoInfo(videoId: string) {
    isLoadingVideoInfo = true;
    currentVideoTitle = "読み込み中...";
    currentVideoAuthor = "";
    try {
      const url = `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        currentVideoTitle = data.title || "貼り付けられた動画";
        currentVideoAuthor = data.author_name || "";
      } else {
        currentVideoTitle = "貼り付けられた動画";
      }
    } catch (e) {
      currentVideoTitle = "貼り付けられた動画";
    }
    isLoadingVideoInfo = false;
  }

  function handleYoutubeMessage(event: MessageEvent) {
    if (typeof event.origin === "string" && event.origin.includes("youtube")) {
      let data = event.data;
      if (typeof data === "string") {
        try {
          data = JSON.parse(data);
        } catch (e) {
          return;
        }
      }
      if (data && data.event === "infoDelivery" && data.info) {
        // Synchronize manual seeks (timeline jumps)
        if (data.info.currentTime !== undefined) {
          const newTime = data.info.currentTime;
          const diff = Math.abs(newTime - lastLocalCurrentTime);

          if (diff > 1.5 && lastLocalCurrentTime > 0) {
            if (isSpeakerActive) {
              fetchNui("seekYouTubeSpeaker", {
                timestamp: Math.floor(newTime),
              }).catch(() => {});
            }
          }

          lastLocalCurrentTime = newTime;
          localCurrentTime = newTime;
        }

        // Synchronize play/pause state
        if (data.info.playerState !== undefined) {
          const newState = data.info.playerState;
          if (newState !== lastPlayerState) {
            if (isSpeakerActive) {
              if (newState === 2) {
                fetchNui("pauseYouTubeSpeaker", {}).catch(() => {});
              } else if (newState === 1) {
                fetchNui("resumeYouTubeSpeaker", {}).catch(() => {});
              }
            }
            lastPlayerState = newState;
          }
        }
      }
    }
  }

  onMount(() => {
    window.addEventListener("message", handleYoutubeMessage);
  });

  function getYouTubeId(url: string): string | null {
    try {
      const u = new URL(url);
      if (u.hostname.includes("youtu.be")) {
        return u.pathname.substring(1);
      }
      return u.searchParams.get("v");
    } catch (e) {
      const regExpOld =
        /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
      const match = url.match(regExpOld);
      return match && match[2].length === 11 ? match[2] : null;
    }
  }

  async function handlePlayUrl() {
    if (!videoUrl.trim()) return;
    errorMessage = "";

    const parsedId = getYouTubeId(videoUrl);
    if (parsedId) {
      currentVideoId = parsedId;
      iframeStartTime = 0;
      localCurrentTime = 0;
      lastLocalCurrentTime = 0;
      lastPlayerState = -1;

      fetchVideoInfo(parsedId);

      if (isSpeakerActive) {
        playOnSpeaker();
      }
    } else {
      errorMessage = "有効なYouTube動画URLを入力してください。";
    }

    videoUrl = "";
  }

  async function toggleSpeaker() {
    if (!currentVideoId) return;

    if (isSpeakerActive) {
      // Deactivate speaker, switch back to phone
      try {
        const res = await fetchNui<{ success: boolean; timestamp?: number }>(
          "stopYouTubeSpeaker",
          {},
        );
        if (res && res.timestamp !== undefined) {
          iframeStartTime = res.timestamp;
          localCurrentTime = res.timestamp;
        }
        isSpeakerActive = false;
      } catch (e) {
        // Silently ignore NUI call errors
      }
    } else {
      // Activate speaker
      isSpeakerActive = true;
      playOnSpeaker();
    }
  }

  async function playOnSpeaker() {
    if (!currentVideoId) return;
    try {
      const url = `https://www.youtube.com/watch?v=${currentVideoId}&t=${Math.floor(localCurrentTime)}`;
      await fetchNui("playYouTubeSpeaker", {
        videoId: currentVideoId,
        url,
        timestamp: Math.floor(localCurrentTime),
      });
    } catch (e) {
      isSpeakerActive = false;
    }
  }

  onDestroy(async () => {
    window.removeEventListener("message", handleYoutubeMessage);
    if (isSpeakerActive) {
      try {
        await fetchNui("stopYouTubeSpeaker", {});
      } catch (e) {
        // Ignore
      }
    }
  });
</script>

<Page
  class="bg-white dark:bg-black text-gray-900 dark:text-white transition-colors duration-300"
>
  <!-- Header -->
  <div class="pt-12 px-2 pb-1 border border-zinc-200 dark:border-zinc-700">
    <div>
      <img
        src={youtubeBlack}
        alt="YouTube"
        class="h-10 dark:hidden"
      />
      <img
        src={youtubeWhite}
        alt="YouTube"
        class="h-10 hidden dark:block"
      />
    </div>
    {#snippet right()}
      <div>
        {#if isSpeakerActive}
          <span class="flex h-2 w-2 relative mr-2">
            <span
              class="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"
            ></span>
            <span class="relative inline-flex rounded-full h-2 w-2 bg-green-500"
            ></span>
          </span>
        {/if}
      </div>
    {/snippet}
  </div>

  <!-- App Content Area -->
  <div class="relative">
    <form
      onsubmit={preventDefault(handlePlayUrl)}
      class="flex items-center px-4 py-4 space-x-2"
    >
      <div class="relative flex-1">
        <input
          type="text"
          placeholder="YouTube URLを入力"
          bind:value={videoUrl}
          class="w-full bg-zinc-50 dark:bg-zinc-900 border-2 border-zinc-200 dark:border-zinc-800 text-black font-bold dark:text-white rounded-xl py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-red-650 transition"
        />
        <ion-icon
          name="search-outline"
          class="absolute left-3.5 top-3.5 text-zinc-500 text-base"
        ></ion-icon>
      </div>
      <Button
        {...{ type: "submit" }}
        class="bg-red-600 dark:bg-red-600 hover:bg-red-500 text-white font-bold w-20 shrink-0"
      >
        再生
      </Button>
    </form>

    {#if errorMessage}
      <div class="text-red-500 text-xs text-center px-4 font-semibold my-2">
        {errorMessage}
      </div>
    {/if}

    {#if currentVideoId}
      <!-- Player & Speaker Controls -->
      <div class="flex flex-col">
        <!-- Player component with custom controls -->
        <YouTubePlayer
          videoId={currentVideoId}
          isMuted={isSpeakerActive}
          startTime={iframeStartTime}
          bind:currentTime={localCurrentTime}
        />

        <div
          class="flex flex-col w-full overflow-hidden px-8 py-4 space-x-2 border-t border-zinc-200 dark:border-zinc-700 bg-white dark:bg-black shadow-lg"
        >
          <h2 class="text-sm font-bold leading-snug line-clamp-2 mb-1">
            {#if isLoadingVideoInfo}
              <span class="text-zinc-500">読み込み中...</span>
            {:else}
              {currentVideoTitle || "不明なタイトル"}
            {/if}
          </h2>
          {#if currentVideoAuthor}
            <p class="text-xs text-zinc-500 dark:text-zinc-400 truncate mb-3">
              {currentVideoAuthor}
            </p>
          {/if}

          <Button
            rounded
            class="w-full font-bold {isSpeakerActive
              ? 'bg-green-600 dark:bg-green-600 hover:bg-green-500'
              : 'bg-red-600 dark:bg-red-600 hover:bg-red-500'} text-white"
            onclick={toggleSpeaker}
          >
            <div class="flex items-center justify-center space-x-2">
              <ion-icon
                name={isSpeakerActive
                  ? "phone-portrait-outline"
                  : "volume-high-outline"}
                class="text-lg"
              ></ion-icon>
              <span
                >{isSpeakerActive
                  ? "スマホに切り替え"
                  : "スピーカーで流す"}</span
              >
            </div>
          </Button>
        </div>
      </div>
    {:else}
      <!-- URL Input Mode -->
      <div class="flex flex-col px-2 space-y-4 py-20">
        <!-- Placeholder Info -->
        <div
          class="flex-1 flex flex-col items-center justify-center text-zinc-400 text-xs text-center px-6"
        >
          <ion-icon name="tv-outline" class="text-8xl text-zinc-650 mb-3"
          ></ion-icon>
          <p
            class=" text-[18px] font-bold mb-1 text-zinc-700 dark:text-zinc-350"
          >
            動画を再生
          </p>
          <p class="text-[14px] leading-relaxed text-zinc-400">
            URLを入力してください
          </p>
        </div>
      </div>
    {/if}
  </div>
</Page>

<style>
  /* Custom anim rules for equalizer and visually appealing pulses */
  @keyframes pulse {
    0%,
    100% {
      transform: scaleY(0.4);
    }
    50% {
      transform: scaleY(1);
    }
  }
</style>
