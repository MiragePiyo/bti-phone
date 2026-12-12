import { writable, type Writable } from 'svelte/store';
import { isEnvBrowser } from './misc';

/**
 * LocalStorageと同期するSvelte Storeを作成します。
 * ブラウザ環境でのみLocalStorageへの保存・読み込みを行います。
 * 
 * @param key LocalStorageのキー
 * @param initialValue 初期値
 * @returns Svelte Writable Store
 */
export function persistedStore<T>(key: string, initialValue: T): Writable<T> {
  // ブラウザ環境かつLocalStorageにデータがあれば読み込む
  let data = initialValue;
  if (isEnvBrowser()) {
    const stored = localStorage.getItem(key);
    if (stored) {
      try {
        data = JSON.parse(stored);
      } catch (e) {
        console.error('Failed to parse localStorage item:', key, e);
      }
    }
  }

  const store = writable<T>(data);

  // Storeの変更を監視してLocalStorageに保存
  store.subscribe((value) => {
    if (isEnvBrowser()) {
      localStorage.setItem(key, JSON.stringify(value));
    }
  });

  return store;
}
