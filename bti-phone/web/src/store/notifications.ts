import { writable, derived } from 'svelte/store';

export interface PhoneNotification {
  id: number;
  app?: string | null; // 送信元の表示名（例: "ウォレット"）
  appId?: string | null; // タップ時に開くアプリID（例: "wallet"）
  title: string;
  message: string;
  icon?: string | null; // ion-icon名
  iconColor?: string | null; // Tailwindクラス or 色
  isRead: boolean;
  createdAt: string;
}

// ロック画面/通知センターに表示する通知リスト（新しい順）
export const notificationsState = writable<PhoneNotification[]>([]);

// 未読件数（バッジ表示などに利用）
export const unreadCount = derived(notificationsState, ($n) =>
  $n.reduce((acc, n) => (n.isRead ? acc : acc + 1), 0),
);

/** 通知リストの先頭に新規通知を追加する */
export function prependNotification(notification: PhoneNotification) {
  notificationsState.update((list) => {
    // 同一IDの重複を避ける
    const filtered = list.filter((n) => n.id !== notification.id);
    return [notification, ...filtered];
  });
}

/** 複数通知を先頭にまとめて1回だけ追加する（peek のバッチ用） */
export function prependNotifications(notifications: PhoneNotification[]) {
  if (notifications.length === 0) return;
  notificationsState.update((list) => {
    const ids = new Set(notifications.map((n) => n.id));
    const filtered = list.filter((n) => !ids.has(n.id));
    // 配列は古い→新しいの順。先頭は新しい方が上なので逆順で連結する
    return [...notifications.slice().reverse(), ...filtered];
  });
}

/** 指定通知を既読にする */
export function markRead(id: number) {
  notificationsState.update((list) =>
    list.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
  );
}

/** 全通知を既読にする */
export function markAllRead() {
  notificationsState.update((list) => list.map((n) => ({ ...n, isRead: true })));
}
