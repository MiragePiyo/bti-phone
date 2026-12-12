<script lang="ts">
  import type { PhoneNotification } from "../../store/notifications";
  import { parseServerDate } from "../../utils/datetime";

  let {
    notification,
    onclick,
  }: {
    notification: PhoneNotification;
    onclick?: (n: PhoneNotification) => void;
  } = $props();

  // 「YYYY-MM-DD HH:MM:SS」形式の createdAt はタイムゾーン情報を持たないサーバー時刻(UTC)を
  // 表しているため、parseServerDate でUTCとして解釈させてからローカル時刻のHH:MMへ整形する。
  // createdAt はDB/ブリッジの都合で文字列以外(数値・オブジェクト等)になることがあるため、
  // 必ず String() で文字列化してから処理する（そうしないと例外でUI全体のレンダリングが落ちてしまい、
  // 次回スマホを開いても復帰しなくなる）。
  let timeLabel = $derived(
    (() => {
      if (
        notification.createdAt === null ||
        notification.createdAt === undefined
      )
        return "";
      const date = parseServerDate(String(notification.createdAt));
      if (isNaN(date.getTime())) return "";
      return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
    })(),
  );

  let iconColorStyle = $derived(
    notification.iconColor && notification.iconColor.startsWith("#")
      ? `color: ${notification.iconColor};`
      : "",
  );
</script>

<!--
  iOS風のフロストガラス通知カード。ロック画面リスト・バナー・peek で共用する。
-->
<button
  type="button"
  data-notification-card
  class="w-full text-left flex items-start gap-3 p-3 rounded-2xl bg-white/85 dark:bg-gray-800/85 border border-white/20 shadow-sm active:scale-[0.98] transition-transform"
  onclick={() => onclick?.(notification)}
>
  <!-- アイコン -->
  <div
    class="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center bg-brand-primary/15 {notification.iconColor &&
    !notification.iconColor.startsWith('#')
      ? notification.iconColor
      : 'text-brand-primary'}"
    style={iconColorStyle}
  >
    <ion-icon
      name={notification.icon || "notifications"}
      style="font-size: 20px;"
    ></ion-icon>
  </div>

  <!-- 本文 -->
  <div class="flex-1 min-w-0">
    <div class="flex items-center justify-between gap-2">
      <span
        class="text-xs font-semibold text-gray-500 dark:text-gray-400 truncate"
      >
        {notification.app || "通知"}
      </span>
      <span class="text-[11px] text-gray-400 dark:text-gray-500 shrink-0">
        {timeLabel}
      </span>
    </div>
    <div class="text-sm font-bold text-gray-900 dark:text-white truncate">
      {notification.title}
    </div>
    <div
      class="text-xs text-gray-700 dark:text-gray-300 leading-relaxed line-clamp-2"
    >
      {notification.message}
    </div>
  </div>
</button>
