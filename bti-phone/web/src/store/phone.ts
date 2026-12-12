import { persistedStore } from '../utils/storage';

export interface PhoneState {
  activeApp: string | null;
  locked: boolean;
  theme: 'light' | 'dark';
  volume: number;
  locale: 'en' | 'ja';
  wallpaperUrl: string;
  wallpaperTheme: 'light' | 'dark';
  // ホーム画面のステータスバー/ホームインジケータの色。
  // 'auto' = 壁紙輝度で自動判定 / 'light' = 明るい背景用(黒) / 'dark' = 暗い背景用(白)
  barOverride: 'auto' | 'light' | 'dark';
  scale: number;
  ownNumber: string;
  ownName: string;
  avatar: string;
}

const initialState: PhoneState = {
  activeApp: null, // null means Home Screen
  locked: true, // スマホを開いた直後はロック画面
  theme: 'light',
  volume: 0.5,
  locale: 'en',
  wallpaperUrl: '',
  wallpaperTheme: 'dark',
  barOverride: 'auto',
  scale: 1.0,
  ownNumber: '',
  ownName: '',
  avatar: '',
};

// OSの基本設定もブラウザリロードで維持できるように persistedStore を使用
export const phoneState = persistedStore<PhoneState>('os_phone_state', initialState);

// 現在の時間を管理するカスタムストア (表示用)
import { readable, derived } from 'svelte/store';

// 表示はHH:MMのみで秒を使わないため、分境界に同期して1分ごとに更新する（描画負荷対策）
export const currentTime = readable(new Date(), function start(set) {
  let interval: ReturnType<typeof setInterval> | undefined;
  const timeout = setTimeout(() => {
    set(new Date());
    interval = setInterval(() => set(new Date()), 60000);
  }, 60000 - (Date.now() % 60000));

  return function stop() {
    clearTimeout(timeout);
    if (interval) clearInterval(interval);
  };
});

// テーマ設定に関わらず常に暗い背景で描画されるアプリのID。
// ステータスバー/ホームインジケータの色を白系に固定するために使う。
export const DARK_APPS = ['calculator', 'camera', 'photos'];

// ステータスバー・ホームインジケータの実効テーマ（文字/バーの色を決める）。
// - ホーム画面: barOverride が 'auto' なら壁紙輝度(wallpaperTheme)、それ以外は手動指定を優先
//   （外部URL壁紙は CORS で輝度解析できず暗色フォールバックになるため、手動切替の逃げ道を用意）
// - 常時暗色アプリ(DARK_APPS): 'dark' 固定
// - それ以外のアプリ: 電話のテーマ設定に従う（アプリ背景が bg-[#F2F2F7] dark:bg-black で一致するため）
export const systemBarTheme = derived(phoneState, ($p) => {
  if ($p.activeApp === null) {
    return $p.barOverride && $p.barOverride !== 'auto'
      ? $p.barOverride
      : $p.wallpaperTheme;
  }
  if (DARK_APPS.includes($p.activeApp)) return 'dark';
  return $p.theme;
});
