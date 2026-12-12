<script lang="ts">
  import { Notification } from "konsta/svelte";
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { phoneState } from "../../store/phone";
  import {
    prependNotification,
    markRead,
    type PhoneNotification,
  } from "../../store/notifications";
  import { fetchNui } from "../../utils/fetchNui";

  // 現在表示中の通知（1件ずつ表示）
  let current = $state<PhoneNotification | null>(null);
  let opened = $state(false);
  let hideTimer: ReturnType<typeof setTimeout> | null = null;

  // スマホが開いている時に届いた通知をバナー表示する
  useNuiEvent<PhoneNotification>("notification:new", (n) => {
    // ロック画面/通知センターのリストにも反映
    prependNotification(n);
    // そのアプリを開いている間は、同アプリ宛のバナーを出さない。
    // 画面に既に出ている内容を、上からもう一度かぶせても邪魔なだけ。
    // （リストへの追加は上で済ませているので通知センターには残る）
    //
    // 以前は messages だけを対象にしていたが、ぴよったー・ヒント等でも
    // 同じことが起きるため全アプリに一般化した。
    if (n.appId && $phoneState.activeApp === n.appId) return;
    show(n);
  });

  function show(n: PhoneNotification) {
    if (hideTimer) clearTimeout(hideTimer);
    current = n;
    opened = true;
    // 約4.5秒で自動的に引っ込める
    hideTimer = setTimeout(() => {
      opened = false;
    }, 4500);
  }

  function close() {
    opened = false;
    if (hideTimer) clearTimeout(hideTimer);
  }

  // バナータップ: 既読化して該当アプリを開く
  function onClick() {
    if (!current) return;
    const n = current;
    markRead(n.id);
    fetchNui("markNotificationRead", { id: n.id }).catch(() => {});
    if (n.appId) {
      phoneState.update((s) => ({ ...s, locked: false, activeApp: n.appId! }));
    }
    close();
  }

  let iconColorStyle = $derived(
    current?.iconColor && current.iconColor.startsWith("#")
      ? `color: ${current.iconColor};`
      : "",
  );
</script>

{#if current}
  <!-- Konsta既定の top-safe-2 は実機の safe-area-inset-top に依存するが、この擬似フレームでは
       ほぼ0になり、スマホの枠の上端の真下に重なって
       隠れてしまう。pt-12(48px)分だけ開始位置を下げてグラフィックの下に確実にクリアさせる。 -->
  <Notification
    {opened}
    onclick={onClick}
    title={current.app || "通知"}
    titleRightText={current.title}
    text={current.message}
    class="top-12!"
  >
    {#snippet icon()}
      <div
        class="w-8 h-8 rounded-lg flex items-center justify-center bg-brand-primary/15 {current?.iconColor &&
        !current.iconColor.startsWith('#')
          ? current.iconColor
          : 'text-brand-primary'}"
        style={iconColorStyle}
      >
        <ion-icon
          name={current?.icon || "notifications"}
          style="font-size: 18px;"
        ></ion-icon>
      </div>
    {/snippet}
  </Notification>
{/if}
