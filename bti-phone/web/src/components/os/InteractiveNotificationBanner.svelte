<script lang="ts">
  import { Notification, Button } from "konsta/svelte";

  // 応答が必要な着信(AirDrop・クルー招待等)を、既存の通知バナー(NotificationBanner.svelte)と
  // 同じ konsta Notification の見た目で表示するための共通コンポーネント。
  // 全画面ブロッキングのオーバーレイではなく、他の通知と同じ「上から覗くバナー」形式にすることで
  // 操作中の画面を隠さず、辞退/受け入れをその場で選べるようにする。
  let {
    opened,
    appName,
    icon,
    iconColor = "text-brand-primary",
    message,
    thumbnail = null,
    acceptLabel = "受け入れる",
    declineLabel = "辞退",
    busy = false,
    onAccept,
    onDecline,
  }: {
    opened: boolean;
    appName: string;
    icon: string;
    iconColor?: string;
    message: string;
    thumbnail?: string | null;
    acceptLabel?: string;
    declineLabel?: string;
    busy?: boolean;
    onAccept: () => void;
    onDecline: () => void;
  } = $props();

  let iconColorStyle = $derived(
    iconColor.startsWith("#") ? `color: ${iconColor};` : "",
  );
</script>

<Notification {opened} title={appName} text={message} class="top-12!">
  {#snippet icon()}
    <div
      class="w-8 h-8 rounded-lg flex items-center justify-center bg-brand-primary/15 {iconColor.startsWith(
        '#',
      )
        ? ''
        : iconColor}"
      style={iconColorStyle}
    >
      <ion-icon name={icon} style="font-size: 18px;"></ion-icon>
    </div>
  {/snippet}
  {#snippet children()}
    <div class="flex items-start gap-2 mt-1.5">
      {#if thumbnail}
        <img
          src={thumbnail}
          alt=""
          class="w-12 h-12 rounded-lg object-cover shrink-0"
        />
      {/if}
      <div class="flex-1 flex gap-2">
        <Button
          rounded
          outline
          small
          disabled={busy}
          onclick={onDecline}
          class="flex-1"
        >
          {declineLabel}
        </Button>
        <Button rounded small disabled={busy} onclick={onAccept} class="flex-1">
          {busy ? "処理中..." : acceptLabel}
        </Button>
      </div>
    </div>
  {/snippet}
</Notification>
