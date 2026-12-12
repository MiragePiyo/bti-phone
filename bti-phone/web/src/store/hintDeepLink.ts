import { writable } from "svelte/store";

/** 目標アプリなどからヒントの特定ページを開くための一時リンク。開いたら null に戻す。 */
export const hintDeepLink = writable<string | null>(null);
