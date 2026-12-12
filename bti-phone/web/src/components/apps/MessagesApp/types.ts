// メッセージアプリ（DM・グループチャット）の型定義
// サーバー(server/messages.lua)の formatConversation / formatMessageRow と対応する

import { parseServerDate } from "../../../utils/datetime";
import type { Translate } from "../../../store/i18n";

export interface ChatMember {
  citizenid: string;
  name: string;
  number: string;
  avatar: string | null;
  isSelf: boolean;
  isOnline: boolean;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderCitizenid: string;
  senderName: string;
  content: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | null;
  createdAt: string; // 'YYYY-MM-DD HH:mm:ss'
  isMine: boolean;
}

export interface Conversation {
  id: number;
  isGroup: boolean;
  name: string; // DMは相手の名前、グループはグループ名
  avatar: string | null;
  members: ChatMember[];
  unreadCount: number;
  lastMessage: ChatMessage | null;
  isOnline: boolean; // DM: 相手 / グループ: 自分以外の誰かがオンライン
}

// サーバーからの新着メッセージプッシュ（action: 'messages:new'）
export interface NewMessagePush {
  conversationId: number;
  message: ChatMessage;
  // グループ名変更時のみ入る。開いている会話の題をその場で更新するために使う
  conversationName?: string;
}

// グループ名変更の応答（サーバー renameGroupChat）
export interface RenameGroupChatResult {
  conversationId: number;
  name: string;
  message?: ChatMessage;
}

/** 添付URLの拡張子から動画かどうかを判定する（判定不能なら画像扱い） */
export function detectMediaType(url: string): "image" | "video" {
  return /\.(mp4|webm|ogv|mov|m4v)(\?|#|$)/i.test(url) ? "video" : "image";
}

/** サーバー日時文字列(UTC・タイムゾーンなし) → ローカル時刻 'HH:mm' */
export function formatTime(dateStr: string): string {
  if (!dateStr) return "";
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/** 一覧用: 今日なら時刻、昨日なら「昨日」、それ以前は「M/D」（すべてローカル日付基準） */
export function formatListDate(dateStr: string, t: Translate): string {
  if (!dateStr) return "";
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  const dateOnly = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - dateOnly.getTime()) / 86400000);
  if (diffDays <= 0) {
    return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
  }
  if (diffDays === 1) return t("yesterday");
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** メッセージ画面の日付区切り用: 'M月D日 (曜)'（ローカル日付基準） */
export function formatDayLabel(dateStr: string, t: Translate): string {
  if (!dateStr) return "";
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  const weekdays = t("weekdays").split(",");
  return t("dayLabel")
    .replace("{month}", String(date.getMonth() + 1))
    .replace("{day}", String(date.getDate()))
    .replace("{weekday}", weekdays[date.getDay()] ?? "");
}

/** メッセージのプレビュー文字列（会話一覧用）。絵文字はCEFでフォールバックせず豆腐になるため使わない */
export function previewText(msg: ChatMessage | null, t: Translate): string {
  if (!msg) return t("noMessagesYet");
  if (msg.content) return msg.content;
  return msg.mediaType === "video" ? t("videoLabel") : t("imageLabel");
}
