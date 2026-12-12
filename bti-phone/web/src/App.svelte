<script lang="ts">
  import { get } from 'svelte/store';
  import type { Component } from 'svelte';
  import { App } from 'konsta/svelte';
  import PhoneFrame from './components/os/PhoneFrame.svelte';
  import StatusBar from './components/os/StatusBar.svelte';
  import HomeScreen from './components/os/HomeScreen.svelte';
  import HomeIndicator from './components/os/HomeIndicator.svelte';
  import AppContainer from './components/os/AppContainer.svelte';
  import LockScreen from './components/os/LockScreen.svelte';
  import NotificationBanner from './components/os/NotificationBanner.svelte';
  import AirDropIncoming from './components/os/AirDropIncoming.svelte';
  import CrewInviteIncoming from './components/os/CrewInviteIncoming.svelte';
  import LawyerBailIncoming from './components/os/LawyerBailIncoming.svelte';
  import CameraOverlay from './components/os/CameraOverlay.svelte';
  import { phoneState } from './store/phone';
  import { cameraActive, cameraQuickRecordPending } from './store/camera';
  import { markAllRead } from './store/notifications';
  import { useNuiEvent } from './utils/useNuiEvent';
  import { fetchNui } from './utils/fetchNui';

  // スマホを閉じた状態からのクイック録画ショートカット(マウスボタン等)。
  // ロックを解除しつつカメラを起動し、CameraOverlay側で動画モード+録画開始まで行わせる。
  // 既にカメラが起動中(=2回目以降の押下で録画を停止したい場合)は、CameraOverlay自身の
  // 同名イベントリスナーに処理を譲るため、ここでは何もしない。
  useNuiEvent<undefined>('quickStartVideoRecording', () => {
    if (get(cameraActive)) return;
    markAllRead();
    fetchNui('markAllNotificationsRead').catch(() => {});
    phoneState.update((s) => ({ ...s, locked: false }));
    cameraQuickRecordPending.set(true);
    cameraActive.set(true);
  });

  type PhoneAppId = string;
  const APP_LOADERS: Record<PhoneAppId, () => Promise<{ default: Component }>> = {
    settings: () => import('./components/apps/SettingsApp/SettingsApp.svelte'),
    garage: () => import('./components/apps/GarageApp/GarageApp.svelte'),
    wallet: () => import('./components/apps/WalletApp/WalletApp.svelte'),
    contacts: () => import('./components/apps/ContactsApp/ContactsApp.svelte'),
    youtube: () => import('./components/apps/YouTubeApp/YouTubeApp.svelte'),
    emergency: () => import('./components/apps/EmergencyApp/EmergencyApp.svelte'),
    crypto: () => import('./components/apps/CryptoApp/CryptoApp.svelte'),
    notes: () => import('./components/apps/NotesApp/NotesApp.svelte'),
    calculator: () => import('./components/apps/CalculatorApp/CalculatorApp.svelte'),
    reminders: () => import('./components/apps/RemindersApp/RemindersApp.svelte'),
    camera: () => import('./components/apps/CameraApp/CameraApp.svelte'),
    photos: () => import('./components/apps/PhotosApp/PhotosApp.svelte'),
    piyotter: () => import('./components/apps/PiyotterApp/PiyotterApp.svelte'),
    messages: () => import('./components/apps/MessagesApp/MessagesApp.svelte'),
    hints: () => import('./components/apps/HintsApp/HintsApp.svelte'),
    event: () => import('./components/apps/EventApp/EventApp.svelte'),
    tracker: () => import('./components/apps/TrackerApp/TrackerApp.svelte'),
    goals: () => import('./components/apps/GoalsApp/GoalsApp.svelte'),
    citystate: () => import('./components/apps/CityStateApp/CityStateApp.svelte'),
    estate: () => import('./components/apps/EstateApp/EstateApp.svelte'),
    taxi: () => import('./components/apps/TaxiApp/TaxiApp.svelte'),
    compensation: () => import('./components/apps/CompensationApp/CompensationApp.svelte'),
    insurance: () => import('./components/apps/InsuranceApp/InsuranceApp.svelte'),
  };

  let loadedApps: Record<string, Component> = $state({});
  const loadingIds: Record<string, boolean> = {};

  $effect(() => {
    const id = $phoneState.activeApp;
    if (!id || loadedApps[id] || !APP_LOADERS[id] || loadingIds[id]) return;
    loadingIds[id] = true;
    APP_LOADERS[id]()
      .then((mod) => {
        loadedApps = { ...loadedApps, [id]: mod.default };
      })
      .finally(() => {
        delete loadingIds[id];
      });
  });
</script>

<App theme="ios" dark={$phoneState.theme === 'dark'} safeAreas={false}>
  <!-- スマホ本体（全画面表示/通知peek表示を統一したアニメーションで描画） -->
  <PhoneFrame>
    <StatusBar />

    {#if $phoneState.locked}
      <!-- ロック画面（開いた直後・未読通知を表示） -->
      <LockScreen />
    {:else}
      {#if $cameraActive}
        <!-- カメラ撮影中はどのアプリからの起動でも本体画面をカメラUIに差し替える
             （ComposeTweet等「その場で撮影して添付」フローでも activeApp を変えずに済む） -->
        <CameraOverlay />
      {:else}
        <!-- アクティブなアプリがある場合のみ AppContainer を表示 -->
        {#if $phoneState.activeApp !== null}
          <AppContainer>
            {#if loadedApps[$phoneState.activeApp]}
              {@const ActiveApp = loadedApps[$phoneState.activeApp]}
              <ActiveApp />
            {:else}
              <!-- チャンク読み込み中。白い画面で固まらないようアプリ枠の色だけ出す -->
              <div class="absolute inset-0 bg-[#F2F2F7] dark:bg-black"></div>
            {/if}
          </AppContainer>
        {/if}

        <!-- ホーム画面はアプリ未起動時のみ表示 -->
        {#if $phoneState.activeApp === null}
          <HomeScreen />
        {/if}
      {/if}

      <!-- ホームインジケーターはロック画面以外(カメラ撮影中含む)で常時表示し、
           どの画面からでもホームへ戻れるようにする -->
      <HomeIndicator />
    {/if}

    <!-- アプリ利用中に届いた通知のバナー（スマホ枠内・最前面） -->
    <NotificationBanner />

    <!-- 他プレイヤーからのAirDrop着信（ロック画面上でも表示） -->
    <AirDropIncoming />

    <!-- LS強盗のクルー招待着信（ロック画面上でも表示） -->
    <CrewInviteIncoming />

    <!-- 保釈依頼（弁護士向け着信） -->
    <LawyerBailIncoming />
  </PhoneFrame>
</App>
