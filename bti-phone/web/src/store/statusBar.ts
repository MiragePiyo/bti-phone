import { writable } from "svelte/store";

// 画像の全画面表示など、ステータスバーを一時的に隠したいアプリ側の要求（永続化しない一時的なUI状態）。
export const statusBarHidden = writable(false);
