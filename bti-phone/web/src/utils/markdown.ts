import { marked } from "marked";
import DOMPurify from "dompurify";

marked.setOptions({ breaks: true, gfm: true });

/** AIの返信などの信頼できないMarkdown文字列を、サニタイズ済みの安全なHTMLに変換する */
export function renderMarkdown(text: string): string {
  // 末尾の余分な改行が空の段落として描画され、吹き出し下部に余白ができるのを防ぐ
  const trimmed = (text ?? "").replace(/\s+$/, "");
  const rawHtml = marked.parse(trimmed, { async: false }) as string;
  // markedはタグの外側に末尾の改行文字を付与することがあり、それも念のため除去する
  return DOMPurify.sanitize(rawHtml.replace(/\s+$/, ""), { ALLOWED_ATTR: [] });
}
