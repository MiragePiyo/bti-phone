<script lang="ts">
  import { currentTime, phoneState } from "../../store/phone";
  import { cameraActive } from "../../store/camera";
  import {
    notificationsState,
    markRead,
    markAllRead,
    type PhoneNotification,
  } from "../../store/notifications";
  import { t } from "../../store/i18n";
  import { fetchNui } from "../../utils/fetchNui";
  import { playClickSound } from "../../utils/audio";
  import NotificationCard from "./NotificationCard.svelte";

  let flashlightOn = $state(false);

  async function toggleFlashlight() {
    try {
      const res = await fetchNui<{ on: boolean }>("toggleFlashlight");
      flashlightOn = !!res?.on;
    } catch (e) {
      console.error("Failed to toggle flashlight:", e);
    }
  }

  // ロック画面から直接カメラを起動する（実機のロック画面同様、解除しつつ即カメラへ）
  function launchCameraFromLock() {
    playClickSound();
    markAllRead();
    fetchNui("markAllNotificationsRead").catch(() => {});
    phoneState.update((s) => ({ ...s, locked: false, activeApp: null }));
    cameraActive.set(true);
  }

  // 時刻・日付表示
  let timeString = $derived(
    (() => {
      const h = String($currentTime.getHours()).padStart(2, "0");
      const m = String($currentTime.getMinutes()).padStart(2, "0");
      return `${h}:${m}`;
    })(),
  );
  let dateString = $derived(
    (() => {
      const locale = $phoneState.locale === "ja" ? "ja-JP" : "en-US";
      return $currentTime.toLocaleDateString(locale, {
        weekday: "long",
        month: "long",
        day: "numeric",
      });
    })(),
  );

  // ホーム画面は壁紙のテーマに追従（ロック画面も壁紙上に出るため）
  let isDark = $derived($phoneState.wallpaperTheme === "dark");

  // ロックを解除してホーム or 指定アプリへ遷移する
  function unlock(appId: string | null = null) {
    // 状態更新を先に行い、効果音（環境によっては失敗しうる）に依存しないようにする
    phoneState.update((s) => ({ ...s, locked: false, activeApp: appId }));
    playClickSound();
  }

  // 通知タップ: 既読化し、appId があればそのアプリを開く
  function onNotificationClick(n: PhoneNotification) {
    markRead(n.id);
    fetchNui("markNotificationRead", { id: n.id }).catch(() => {});
    unlock(n.appId ?? null);
  }

  // スワイプ/タップで解除。全通知を既読化する
  function dismissAll() {
    markAllRead();
    fetchNui("markAllNotificationsRead").catch(() => {});
    unlock(null);
  }

  // --- スワイプアップ検知 ---
  let dragStartY = $state<number | null>(null);
  let dragOffset = $state(0);
  // ポインタが「スワイプして解除」ヒント上から開始したか。
  // setPointerCapture中はヒント(button)自身のonclickがすり替わって発火しなくなるため、
  // タップでの解除もこのフラグ経由でonPointerUp側から呼び出す。
  let dragStartedOnHint = false;

  function onPointerDown(e: PointerEvent) {
    // 通知カード・下部のフラッシュ/カメラボタン上から始まった場合はスワイプ扱いにしない。
    // setPointerCaptureすると後続のclickイベントのターゲットがこのルート要素にすり替わり、
    // ボタンのonclickが発火しなくなってしまうため。
    if ((e.target as HTMLElement).closest("[data-notification-card], [data-lockscreen-action]")) return;
    dragStartedOnHint = !!(e.target as HTMLElement).closest("[data-unlock-hint]");
    dragStartY = e.clientY;
    dragOffset = 0;
    // pointer capture で、要素外に出てもmove/upを確実に受け取る（NUIでの取りこぼし対策）
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
  }
  function onPointerMove(e: PointerEvent) {
    if (dragStartY === null) return;
    const delta = e.clientY - dragStartY;
    // 上方向（負）のみ追従
    dragOffset = Math.min(0, delta);
  }
  function onPointerUp() {
    if (dragStartY === null) return;
    // ほぼ動いていなければ「タップ」とみなす（解除ヒントのタップショートカット用）。
    // ヒント上から始まっていても、閾値未満の中途半端なドラッグはスワイプ未達として
    // 通常のスワイプ同様スナップバックさせる（実機のロック画面と同じ挙動）。
    const isTap = Math.abs(dragOffset) < 5;
    if (dragOffset < -60 || (dragStartedOnHint && isTap)) {
      dismissAll();
    }
    dragStartY = null;
    dragOffset = 0;
    dragStartedOnHint = false;
  }

  let unreadNotifications = $derived(
    $notificationsState.filter((n) => !n.isRead),
  );

  // ロック画面に同時に描画するカードの上限（超過分は「他N件」に集約。描画負荷対策）
  const MAX_VISIBLE_NOTIFICATIONS = 8;
  let visibleNotifications = $derived(
    unreadNotifications.slice(0, MAX_VISIBLE_NOTIFICATIONS),
  );
  let hiddenCount = $derived(
    unreadNotifications.length - visibleNotifications.length,
  );
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
  class="absolute inset-0 z-30 flex flex-col select-none"
  style="transform: translateY({dragOffset}px); transition: {dragStartY === null
    ? 'transform 0.3s ease'
    : 'none'};"
  onpointerdown={onPointerDown}
  onpointermove={onPointerMove}
  onpointerup={onPointerUp}
  onpointercancel={onPointerUp}
>
  <!-- 時刻・日付（ステータスバーの下に配置） -->
  <div
    class="pt-24 px-6 text-center {isDark ? 'text-white' : 'text-black'}"
    style="text-shadow: 0 1px 8px rgba(0,0,0,0.25);"
  >
    <div class="text-base font-medium opacity-90">{dateString}</div>
    <div class="text-7xl font-semibold tracking-tight leading-none mt-1">
      {timeString}
    </div>
  </div>

  <!-- 未読通知リスト -->
  <div
    class="flex-1 overflow-y-auto no-scrollbar px-3 mt-8 flex flex-col gap-2"
  >
    {#each visibleNotifications as n (n.id)}
      <NotificationCard notification={n} onclick={onNotificationClick} />
    {/each}
    {#if hiddenCount > 0}
      <div
        class="text-center text-xs font-medium py-2 rounded-2xl bg-white/60 dark:bg-gray-800/60 {isDark
          ? 'text-white/80'
          : 'text-black/70'}"
      >
        他{hiddenCount}件の通知
      </div>
    {/if}
  </div>

  <!-- 下部行: フラッシュライト・解除ヒント・カメラ起動（実機ロック画面と同じ配置） -->
  <div class="pb-10 pt-4 flex items-center justify-between px-8">
    <button
      type="button"
      data-lockscreen-action
      onclick={toggleFlashlight}
      class="w-12 h-12 rounded-full bg-white/30 flex items-center justify-center active:scale-95 transition-transform {isDark
        ? 'text-white'
        : 'text-black'}"
      aria-label="フラッシュライト切替"
    >
      <ion-icon
        name={flashlightOn ? "flashlight" : "flashlight-outline"}
        style="font-size: 20px;"
      ></ion-icon>
    </button>

    <button
      type="button"
      data-unlock-hint
      class="flex flex-col items-center gap-2 {isDark
        ? 'text-white/80'
        : 'text-black/70'}"
      onclick={dismissAll}
      style="text-shadow: 0 1px 8px rgba(0,0,0,0.25);"
    >
      <ion-icon name="chevron-up" style="font-size: 22px;"></ion-icon>
      <span class="text-xs font-medium">{$t("unlockHint")}</span>
    </button>

    <button
      type="button"
      data-lockscreen-action
      onclick={launchCameraFromLock}
      class="w-12 h-12 rounded-full bg-white/30 flex items-center justify-center active:scale-95 transition-transform {isDark
        ? 'text-white'
        : 'text-black'}"
      aria-label="カメラを起動"
    >
      <ion-icon name="camera-outline" style="font-size: 20px;"></ion-icon>
    </button>
  </div>
</div>
