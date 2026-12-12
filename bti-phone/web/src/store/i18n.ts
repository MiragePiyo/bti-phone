import { derived } from 'svelte/store';
import { phoneState } from './phone';
import en from '../locales/en';
import ja from '../locales/ja';

export type TranslationKey = keyof typeof en;
export type Translate = (key: TranslationKey) => string;

const locales: Record<string, Record<string, string>> = {
  en,
  ja,
};

/**
 * 翻訳関数を返すderived store。
 * 使い方: $t('settings') => '設定' (言語がjaの場合)
 */
export const t = derived(phoneState, ($phone) => {
  const lang = $phone.locale || 'en';
  const dict = locales[lang] || locales.en;
  return (key: TranslationKey): string => {
    return dict[key] || locales.en[key] || key;
  };
});
