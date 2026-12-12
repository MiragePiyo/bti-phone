import { persistedStore } from '../utils/storage';

export interface SettingsState {
  airplaneMode: boolean;
  wifi: boolean;
  bluetooth: boolean;
  cellular: boolean;
}

const initialState: SettingsState = {
  airplaneMode: false,
  wifi: true,
  bluetooth: true,
  cellular: true,
};

// 設定アプリの状態を管理するストア。ブラウザ環境では LocalStorage に保存される。
export const settingsState = persistedStore<SettingsState>('os_settings_state', initialState);
