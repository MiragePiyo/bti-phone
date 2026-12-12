import { parseServerDate } from "../../../utils/datetime";

export interface Tweet {
  id: number;
  // Discord Embed用外部公開URL(/bti-phone/tweet/<publicId>)に使うUUID。連番idは外部に出さない
  publicId: string;
  citizenid: string;
  authorName: string;
  // ぴよったーID(小文字英数字・固定)。プロフィールJOINで取得され「@id」として表示する
  authorId: string;
  authorAvatar: string | null;
  /** 公式アカウント（認証マーク表示）。女神など運営側のNPCだけ true */
  authorOfficial?: boolean;
  content: string;
  // 添付メディアのURL（画像・動画共通。種別はmediaTypeで判別する）
  imageUrl: string | null;
  mediaType: "image" | "video" | null;
  replyToId: number | null;
  // 引用リツイート元のツイートID（自身が引用リツイートの場合のみ非null）
  quoteTweetId: number | null;
  // quoteTweetIdがある場合の引用元プレビュー。引用元が削除済みの場合はnullのまま
  // （quoteTweetIdはあるがquotedTweetが無い＝「このツイートは削除されました」表示）
  quotedTweet?: QuotedTweetPreview | null;
  replyCount: number;
  likeCount: number;
  retweetCount: number;
  impressionCount: number;
  createdAt: string;
  isLiked: boolean;
  isRetweeted: boolean;
  // profileスコープでのみ付与。「本人の投稿」ではなく「本人がりぴよったーした他人の投稿」として
  // 一覧に含まれていることを示す（表示名はProfileView側でretweetedByNameとして補完する）
  isRetweet?: boolean;
  isMine: boolean;
  /** フィード用。この投稿への先頭返信を1件だけぶら下げる（Xと同じ見せ方） */
  firstReply?: Tweet | null;
  /** 先頭返信を除いた残りの返信数。「返信を表示」の出し分けに使う */
  moreReplyCount?: number;
}

// 引用リツイートに埋め込む引用元ツイートの簡易プレビュー（カウント・アクションは持たない）
export interface QuotedTweetPreview {
  id: number;
  authorName: string;
  authorId: string;
  authorAvatar: string | null;
  authorOfficial?: boolean;
  content: string;
  imageUrl: string | null;
  mediaType: "image" | "video" | null;
  createdAt: string;
}

export interface TweetActivity {
  id: number;
  type: "reply" | "mention" | "like" | "retweet";
  tweetId: number;
  actorName: string;
  actorAvatar: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface ProfileTarget {
  citizenid: string;
  name: string;
  avatar: string | null;
}

export interface TrendingHashtag {
  tag: string;
  count: number;
}

export interface AiTrend {
  topic: string;
  summary: string;
  /** 埋め込みで決定的に付く分類ラベル（事件 / 相場 / 警察 …）。UIの「〇〇・トレンド」 */
  category: string;
  /** クラスタに含まれる実際の投稿数。LLMの主観ではなく実数 */
  postCount: number;
  /**
   * クラスタに含まれる実際のツイートID。
   * 見出しはAIの生成物で本文には存在しないため、キーワード検索では引けない。
   * 「この話題の投稿を見る」は必ずこのIDで引く。
   */
  tweetIds?: number[];
}

export interface AiTrendResponse {
  trends: AiTrend[];
  /** 'YYYY-MM-DD HH:mm:ss'。未生成なら null */
  updatedAt: string | null;
}

export interface PiyotterProfile {
  id: string;
  username: string;
  avatarUrl: string | null;
  bio: string | null;
  /** プロフィール上部のヘッダー画像 */
  bannerUrl: string | null;
  /** 公式アカウント（認証マーク表示） */
  isOfficial?: boolean;
  /** 'YYYY-MM-DD'。「〜年〜月から利用しています」の表示に使う */
  joinedAt: string | null;
  postCount: number;
  isMine: boolean;
}

// ぴよったーDM（1対1のみ）。メッセージアプリのMessagesApp/typesと違い、
// 相手はプロフィール画面から citizenid 直接指定で開始するため電話番号は持たない
export interface PiyotterDmMessage {
  id: number;
  conversationId: number;
  senderCitizenid: string;
  content: string;
  mediaUrl: string | null;
  mediaType: "image" | "video" | null;
  createdAt: string; // 'YYYY-MM-DD HH:mm:ss'
  isMine: boolean;
}

export interface PiyotterDmConversation {
  id: number;
  partnerCitizenid: string;
  partnerName: string;
  partnerId: string | null;
  partnerAvatar: string | null;
  /** 相手が公式アカウントか（認証マーク表示） */
  partnerOfficial?: boolean;
  unreadCount: number;
  lastMessage: PiyotterDmMessage | null;
}

// サーバーからの新着DMプッシュ（action: 'piyotterDm:new'）
export interface NewPiyotterDmPush {
  conversationId: number;
  message: PiyotterDmMessage;
}

/** 添付URLの拡張子から動画かどうかを判定する（判定不能なら画像扱い） */
export function detectDmMediaType(url: string): "image" | "video" {
  return /\.(mp4|webm|ogv|mov|m4v)(\?|#|$)/i.test(url) ? "video" : "image";
}

/** DM一覧用: 今日なら時刻、昨日なら「昨日」、それ以前は「M/D」（すべてローカル日付基準） */
export function formatDmListDate(dateStr: string): string {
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
  if (diffDays === 1) return "昨日";
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** DMメッセージ画面の日付区切り用: 'M月D日 (曜)'（ローカル日付基準） */
export function formatDmDayLabel(dateStr: string): string {
  if (!dateStr) return "";
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  const weekdays = ["日", "月", "火", "水", "木", "金", "土"];
  return `${date.getMonth() + 1}月${date.getDate()}日 (${weekdays[date.getDay()]})`;
}

/** DMメッセージのプレビュー文字列（会話一覧用）。絵文字はCEFでフォールバックせず豆腐になるため使わない */
export function dmPreviewText(msg: PiyotterDmMessage | null): string {
  if (!msg) return "メッセージはまだありません";
  if (msg.content) return msg.content;
  return msg.mediaType === "video" ? "[動画]" : "[画像]";
}
