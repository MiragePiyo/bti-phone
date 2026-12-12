import { isEnvBrowser } from "./misc";
import { phoneState } from "../store/phone";
import { hintDeepLink } from "../store/hintDeepLink";
import { visibility } from "../store/stores.svelte";

const HINT_TABS = [
  "guide",
  "life",
  "economy",
  "robbery",
  "entertainment",
  "assistant",
] as const;

export type PreviewHintTab = (typeof HINT_TABS)[number];

function query(): URLSearchParams | null {
  if (!isEnvBrowser() || typeof window === "undefined") return null;
  return new URLSearchParams(window.location.search);
}

/** `?app=` / `?guide=` 付きで開いている（撮影・ブラウザ検収用）。 */
export function isBrowserPreview(): boolean {
  const q = query();
  if (!q) return false;
  return (
    q.has("app") ||
    q.has("guide") ||
    q.has("tutorial") ||
    q.has("tab") ||
    q.has("theme") ||
    q.has("peek")
  );
}

/** 通知 peek の撮影用。スマホは閉じたまま覗き窓だけ出す。 */
export function isPeekPreview(): boolean {
  return query()?.has("peek") === true;
}

export function previewHintTab(): PreviewHintTab | null {
  const tab = query()?.get("tab");
  if (!tab) return null;
  return (HINT_TABS as readonly string[]).includes(tab)
    ? (tab as PreviewHintTab)
    : null;
}

/**
 * ブラウザ専用。クエリでロックを外し、指定アプリ／ヒント記事を開く。
 *
 * - `?app=hints`
 * - `?guide=ent_gym`（tutorial でも可。未指定なら hints を開く）
 * - `?tab=entertainment`
 * - `?theme=dark`
 */
export function applyBrowserPreview(): void {
  const q = query();
  if (!q || !isBrowserPreview()) return;

  const app = q.get("app");
  const guide = q.get("guide") || q.get("tutorial");
  const theme = q.get("theme");

  if (q.has("peek")) {
    phoneState.update((s) => ({
      ...s,
      locked: true,
      activeApp: null,
      locale: "ja",
    }));
    visibility.set(false);
    return;
  }

  phoneState.update((s) => ({
    ...s,
    locked: false,
    locale: "ja",
    activeApp: app ?? (guide ? "hints" : s.activeApp),
    theme: theme === "dark" || theme === "light" ? theme : s.theme,
  }));

  // PhoneFrame は visibility が false だと高さが 0。onMount を待たず先に出す。
  visibility.set(true);

  if (guide) hintDeepLink.set(guide);
}
