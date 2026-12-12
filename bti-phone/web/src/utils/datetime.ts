/**
 * サーバー(MySQL/os.date)が返す "YYYY-MM-DD HH:MM:SS" 形式の文字列は、タイムゾーン情報を持たない
 * サーバーのシステム時刻（本環境ではUTC）を表している。これをそのまま `new Date()` に渡すと、
 * ブラウザ側のローカルタイムゾーン（日本時間JST, UTC+9）の時刻として誤解釈され、実際より9時間
 * 過去の時刻として計算されてしまう（例: 投稿直後のツイートが「9時間前」と表示される）。
 * 明示的に "Z" を付与してUTCとして解釈させることで、ブラウザ側で正しくローカル時刻へ変換させる。
 * すでにタイムゾーン情報(Z または ±HH:MM)を含む文字列（例: PhoneFrame の toISOString()
 * によるテスト用ダミー値）はそのまま渡し、二重にZが付与されるのを防ぐ。
 */
export function parseServerDate(dateStr: string | null | undefined): Date {
  // 日付が無い行で画面ごと落ちないよう、無効な日付を返す（呼び出し側は isNaN で弾いている）
  if (!dateStr) return new Date(NaN);
  const isoLike = dateStr.replace(" ", "T");
  const hasTimezone = /(Z|[+-]\d{2}:?\d{2})$/.test(isoLike);
  return new Date(hasTimezone ? isoLike : `${isoLike}Z`);
}

/** 「たった今」「5分前」「3時間前」「2日前」「7/4」のような相対時刻表示に変換する */
export function formatRelativeTime(dateStr: string): string {
  const date = parseServerDate(dateStr);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return "たった今";
  if (diffMin < 60) return `${diffMin}分前`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}時間前`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}日前`;
  return `${date.getMonth() + 1}/${date.getDate()}`;
}

/** "HH:MM" 形式のローカル時刻表示に変換する（不正な値の場合は空文字） */
export function formatLocalTime(dateStr: string): string {
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}

/**
 * ローカル暦日を "YYYY-MM-DD" キーとして取り出す。日付の変わり目（今日/昨日区切りなど）の比較に使う。
 * UTC文字列をそのまま slice(0, 10) すると、UTC上の日付とローカル(JST)上の日付がずれる時間帯
 * （深夜〜朝9時台のJST）で日付の境界を誤判定するため、必ずこの関数を経由すること。
 */
export function localDateKey(dateStr: string): string {
  const date = parseServerDate(dateStr);
  if (isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
