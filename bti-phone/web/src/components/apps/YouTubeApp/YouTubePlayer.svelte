<script lang="ts">
  import { run } from 'svelte/legacy';

  import { onMount, onDestroy } from "svelte";


  
  interface Props {
    videoId: string;
    isMuted?: boolean;
    startTime?: number;
    // Expose player state to parent
    currentTime?: number;
    duration?: number;
    isPlaying?: boolean;
  }

  let {
    videoId,
    isMuted = false,
    startTime = 0,
    currentTime = $bindable(0),
    duration = $bindable(0),
    isPlaying = $bindable(false)
  }: Props = $props();

  let player: any = $state(null);
  let container: HTMLDivElement | undefined = $state();
  let isPlayerReady = $state(false);

  // Controls state
  let volume = $state(80);
  let isDraggingSeek = $state(false);
  let isDraggingVolume = false;
  let seekInputValue = $state(0);
  let pollInterval: any = null;

  function loadYoutubeApi() {
    if ((window as any).YT && (window as any).YT.Player) return;
    if (document.querySelector('script[src*="youtube.com/iframe_api"]')) return;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    const firstScriptTag = document.getElementsByTagName("script")[0];
    if (firstScriptTag && firstScriptTag.parentNode) {
      firstScriptTag.parentNode.insertBefore(tag, firstScriptTag);
    } else {
      document.head.appendChild(tag);
    }
  }

  function initPlayer() {
    if (!container || !videoId) return;
    if (player) {
      try {
        player.destroy();
      } catch (e) {
        /* Ignore */
      }
      player = null;
      isPlayerReady = false;
      isPlaying = false;
      currentTime = 0;
      duration = 0;
      seekInputValue = 0;
    }

    container.innerHTML = '<div class="w-full h-full"></div>';
    const target = container.firstChild as HTMLDivElement;

    player = new (window as any).YT.Player(target, {
      videoId: videoId,
      width: "100%",
      height: "100%",
      playerVars: {
        autoplay: 1,
        enablejsapi: 1,
        controls: 0,
        rel: 0,
        modestbranding: 1,
        fs: 0,
        disablekb: 1,
        hl: "ja",
        start: Math.floor(startTime),
        cc_load_policy: 3,
        mute: isMuted ? 1 : 0,
      },
      events: {
        onReady: (event: any) => {
          isPlayerReady = true;
          if (isMuted) {
            event.target.mute();
          } else {
            event.target.unMute();
            event.target.setVolume(volume);
          }
          duration = event.target.getDuration() || 0;
          startPolling();
        },
        onStateChange: (event: any) => {
          // 1=playing, 2=paused, 0=ended
          isPlaying = event.data === 1;
          if (isPlayerReady) {
            duration = player.getDuration() || 0;
          }
          if (event.data === 1) {
            try {
              // 字幕モジュール自体をプレイヤーからアンロード（破壊）する
              player.unloadModule("captions");
              player.unloadModule("cc");
            } catch (e) {
              // エラー回避用（何もしない）
            }
          }
        },
      },
    });
  }

  function startPolling() {
    if (pollInterval) clearInterval(pollInterval);
    pollInterval = setInterval(() => {
      if (player && isPlayerReady && !isDraggingSeek) {
        try {
          currentTime = player.getCurrentTime() || 0;
          seekInputValue = currentTime;
          if (duration === 0) duration = player.getDuration() || 0;
        } catch (e) {
          /* Ignore */
        }
      }
    }, 500);
  }

  function handleSeekInput(e: Event) {
    seekInputValue = parseFloat((e.target as HTMLInputElement).value);
  }

  function handleSeekChange(e: Event) {
    const t = parseFloat((e.target as HTMLInputElement).value);
    if (player && isPlayerReady) {
      player.seekTo(t, true);
      currentTime = t;
    }
    isDraggingSeek = false;
  }

  function handleVolumeChange(e: Event) {
    volume = parseFloat((e.target as HTMLInputElement).value);
    if (player && isPlayerReady && !isMuted) {
      player.setVolume(volume);
    }
  }

  function togglePlayPause() {
    if (!player || !isPlayerReady) return;
    if (isPlaying) {
      player.pauseVideo();
    } else {
      player.playVideo();
    }
  }

  function formatTime(s: number): string {
    if (!s || isNaN(s)) return "0:00";
    const m = Math.floor(s / 60);
    const sec = Math.floor(s % 60);
    return `${m}:${sec.toString().padStart(2, "0")}`;
  }

  // Reactive: mute/unmute without reload
  run(() => {
    if (player && isPlayerReady) {
      if (isMuted) {
        player.mute();
      } else {
        player.unMute();
        player.setVolume(volume);
      }
    }
  });

  // Reactive: seek when startTime prop changes (switch from speaker to phone)
  run(() => {
    if (player && isPlayerReady && startTime > 0) {
      player.seekTo(startTime, true);
    }
  });

  // Reactive: re-init when videoId changes
  run(() => {
    if (videoId && container) {
      if ((window as any).YT && (window as any).YT.Player) {
        initPlayer();
      }
    }
  });

  onMount(() => {
    loadYoutubeApi();
    const checkApiInterval = setInterval(() => {
      if ((window as any).YT && (window as any).YT.Player) {
        clearInterval(checkApiInterval);
        initPlayer();
      }
    }, 100);
    (window as any).onYouTubeIframeAPIReady = () => {
      clearInterval(checkApiInterval);
      initPlayer();
    };
    return () => clearInterval(checkApiInterval);
  });

  onDestroy(() => {
    if (pollInterval) clearInterval(pollInterval);
    if (player) {
      try {
        player.destroy();
      } catch (e) {
        /* Ignore */
      }
    }
  });
</script>

<div
  class="flex flex-col w-full overflow-hidden  bg-white dark:bg-black shadow-lg"
>
  {#if videoId}
    <!-- Video area -->
    <div class="w-full aspect-video relative pointer-events-none">
      <div bind:this={container} class="w-full h-full"></div>
    </div>

    <!-- Custom controls bar -->
    <div class="bg-white dark:bg-black px-3 pt-2 pb-2.5 space-y-1.5">
      <!-- Seek bar -->
      <div class="flex items-center space-x-2">
        <span
          class="text-[12px] text-zinc-600 dark:text-zinc-400 w-8 text-right shrink-0 font-mono"
          >{formatTime(isDraggingSeek ? seekInputValue : currentTime)}</span
        >
        <div class="relative flex-1 h-4 flex items-center group">
          <!-- Track background -->
          <div
            class="absolute w-full h-2 rounded-full bg-zinc-300 dark:bg-zinc-400 overflow-hidden"
          >
            <div
              class="h-full bg-red-600 transition-none"
              style="width: {duration > 0
                ? ((isDraggingSeek ? seekInputValue : currentTime) / duration) *
                  100
                : 0}%"
            ></div>
          </div>
          <input
            type="range"
            min="0"
            max={duration || 100}
            step="0.5"
            value={isDraggingSeek ? seekInputValue : currentTime}
            onmousedown={() => (isDraggingSeek = true)}
            ontouchstart={() => (isDraggingSeek = true)}
            oninput={handleSeekInput}
            onchange={handleSeekChange}
            class="absolute w-full h-4 opacity-0 cursor-pointer"
          />
        </div>
        <span
          class="text-[12px] text-zinc-600 dark:text-zinc-400 w-8 shrink-0 font-mono"
          >{formatTime(duration)}</span
        >
      </div>

      <!-- Buttons row -->
      <div class="flex items-center space-x-2">
        <!-- Play/Pause -->
        <button
          onclick={togglePlayPause}
          class="text-zinc-600 hover:text-zinc-500 transition shrink-0 w-7 h-7 flex items-center justify-center"
          aria-label="再生・一時停止"
        >
          <ion-icon name={isPlaying ? "pause" : "play"} class="text-xl"
          ></ion-icon>
        </button>

        <!-- Volume icon -->
        <button
          onclick={() => {
            if (player && isPlayerReady) {
              if (volume > 0) {
                volume = 0;
                player.setVolume(0);
              } else {
                volume = 80;
                player.setVolume(80);
              }
            }
          }}
          class="text-zinc-600 dark:text-zinc-400 hover:text-zinc-500 font-bold transition shrink-0 w-6 h-6 flex items-center justify-center"
          aria-label="ミュート・音量切り替え"
        >
          <ion-icon
            name={volume === 0
              ? "volume-mute"
              : volume < 50
                ? "volume-low"
                : "volume-high"}
            class="text-xl"
          ></ion-icon>
        </button>

        <!-- Volume slider -->
        <div class="relative flex-1 max-w-[50px] h-4 flex items-center">
          <div
            class="absolute w-full h-1.5 rounded-full bg-zinc-300 dark:bg-zinc-600 overflow-hidden"
          >
            <div
              class="h-full bg-red-600 dark:bg-zinc-400"
              style="width: {isMuted ? 0 : volume}%"
            ></div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="1"
            value={isMuted ? 0 : volume}
            disabled={isMuted}
            onchange={handleVolumeChange}
            oninput={handleVolumeChange}
            class="absolute w-full h-4 opacity-0 cursor-pointer disabled:cursor-not-allowed"
          />
        </div>

        {#if isMuted}
          <span class="text-[9px] text-green-400 font-bold ml-1 shrink-0"
            >スピーカー中</span
          >
        {/if}
      </div>
    </div>
  {:else}
    <div
      class="w-full aspect-video flex flex-col items-center justify-center text-gray-500 text-xs bg-zinc-950 p-4 text-center"
    >
      <ion-icon name="play-outline" class="text-3xl mb-2 text-red-500"
      ></ion-icon>
      動画を選択またはURLを入力してください
    </div>
  {/if}
</div>

<style>
  input[type="range"] {
    -webkit-appearance: none;
    appearance: none;
    background: transparent;
    width: 100%;
  }
  input[type="range"]::-webkit-slider-thumb {
    -webkit-appearance: none;
    appearance: none;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: white;
    cursor: pointer;
    box-shadow: 0 0 3px rgba(0, 0, 0, 0.6);
    opacity: 0;
    transition: opacity 0.15s;
  }
  div:hover > input[type="range"]::-webkit-slider-thumb {
    opacity: 1;
  }
</style>
