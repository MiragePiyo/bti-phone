<script lang="ts">
  import AppIcon from "./AppIcon.svelte";
  import botaiIcon from "@assets/botaiIcon.png";
</script>

<div
  class="relative z-10 flex-1 px-6 pt-25.5 pb-4 overflow-y-auto no-scrollbar flex flex-col"
>
  <!-- ホーム画面のアプリアイコングリッド -->
  <div class="grid grid-cols-4 gap-y-6 gap-x-4">
    <!-- Settings App Icon -->
    <AppIcon
      appId="settings"
      name="設定"
      iconClass="bg-gray-300 dark:bg-gray-700"
    >
      <ion-icon
        name="settings"
        class="text-gray-700 dark:text-gray-300"
        style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- Garage App Icon -->
    <AppIcon appId="garage" name="ガレージ" iconClass="bg-orange-600">
      <ion-icon name="car-sport" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- ウォレットアプリ -->
    <AppIcon appId="wallet" name="ウォレット" iconClass="bg-[#181818]">
      <ion-icon name="file-tray-full" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <AppIcon appId="messages" name="メッセージ" iconClass="bg-[#60d661] bg-gradient-to-br">
      <ion-icon
        name="chatbubble"
        class="text-white"
        style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <AppIcon appId="contacts" name="連絡先" iconClass="bg-emerald-500">
      <ion-icon name="people" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- YouTube App -->
    <AppIcon appId="youtube" name="YouTube" iconClass="bg-white">
      <ion-icon
        name="logo-youtube"
        class="text-[#FF0000]"
        style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- Emergency SOS App -->
    <AppIcon
      appId="emergency"
      name="緊急"
      iconClass="bg-gradient-to-br from-red-500 to-rose-600"
    >
      <ion-icon name="warning" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- Crypto App -->
    <AppIcon
      appId="crypto"
      name="仮想通貨"
      iconClass="bg-gradient-to-br from-indigo-500 to-purple-600"
    >
      <ion-icon name="trending-up" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- メモ帳アプリ -->
    <AppIcon appId="notes" name="メモ" iconClass="bg-yellow-500">
      <ion-icon name="browsers" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- ヒントアプリ -->
    <AppIcon appId="hints" name="ヒント" iconClass="bg-yellow-400">
      <ion-icon name="bulb" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 電卓アプリ -->
    <AppIcon appId="calculator" name="電卓" iconClass="bg-[#d0d0d0]">
      <ion-icon name="calculator" class="text-[#181818]" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- リマインダアプリ -->
    <AppIcon
      appId="reminders"
      name="リマインダ"
      iconClass="bg-gradient-to-br from-orange-400 to-red-500"
    >
      <ion-icon name="list" class="text-white" style="font-size: 40px;"
      ></ion-icon>
    </AppIcon>

    <!-- カメラアプリ -->
    <AppIcon appId="camera" name="カメラ" iconClass="bg-[#d0d0d0]">
      <ion-icon name="camera" class="text-[#181818]" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 写真アプリ -->
    <AppIcon appId="photos" name="写真" iconClass="bg-white">
      <ion-icon name="images" class="text-[#FF375F]" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- ぴよったー -->
    <AppIcon appId="piyotter" name="ぴよったー" iconClass="bg-sky-50">
      <img
        src={botaiIcon}
        alt="ぴよったー"
        class="w-10 h-10 object-contain"
      />
    </AppIcon>

    <!-- イベントアプリ（進行中の強盗状況確認・放棄） -->
    <AppIcon appId="event" name="イベント" iconClass="bg-gradient-to-br from-amber-500 to-orange-600">
      <ion-icon name="flash" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 探知アプリ（対象車両との距離を信号強度で表示） -->
    <AppIcon appId="tracker" name="探知" iconClass="bg-gradient-to-br from-emerald-500 to-teal-700">
      <ion-icon name="radio" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 目標アプリ（全職業・全シナリオの目標チェーンを一覧表示） -->
    <AppIcon appId="goals" name="目標" iconClass="bg-gradient-to-br from-yellow-400 to-amber-600">
      <ion-icon name="trophy" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 物件アプリ（豪邸の一覧・購入・居住者管理） -->
    <AppIcon appId="estate" name="物件" iconClass="bg-gradient-to-br from-amber-400 to-orange-600">
      <ion-icon name="home" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 雲治安（ウン・チーアン）。治安度＝中国語読みの「チーアン」に姓の「雲」を当てた語呂 -->
    <AppIcon appId="citystate" name="雲治安" iconClass="bg-gradient-to-br from-emerald-400 to-teal-700">
      <ion-icon name="shield-half" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- タクシーアプリ -->
    <AppIcon appId="taxi" name="タクシー" iconClass="bg-amber-500">
      <ion-icon name="car" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 補償アプリ（救済申請窓口） -->
    <AppIcon
      appId="compensation"
      name="補償"
      iconClass="bg-gradient-to-br from-blue-500 to-indigo-600"
    >
      <ion-icon
        name="help-buoy"
        class="text-white"
        style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>

    <!-- 車両保険（故障車の復旧） -->
    <AppIcon appId="insurance" name="保険" iconClass="bg-gradient-to-br from-slate-600 to-slate-800">
      <ion-icon name="shield-checkmark" class="text-white" style="font-size: 38px;"
      ></ion-icon>
    </AppIcon>
  </div>
</div>
