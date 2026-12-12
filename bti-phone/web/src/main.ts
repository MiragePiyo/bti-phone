import './app.css'
import { setAssetPath } from 'ionicons/components';
import { defineCustomElement as defineIonIcon } from 'ionicons/components/ion-icon.js';
import { mount } from 'svelte';
import App from './App.svelte';
import { isEnvBrowser } from './utils/misc';
import { applyBrowserPreview } from './utils/preview';

// FiveM の CEF(Chromium) は CSS :has(+ :is(...)) が正しく効かず、Konsta の
// BlockTitle→List 間隔詰め(has-[+…]:-mb-6)が無視されて間隔が広がる。:has() の
// 対応可否は @supports でも CEF では正しく検出できないため、実行環境そのものを
// 判定し、CEF(=ブラウザでない)時だけ .env-game を付与して app.css 側で補正する。
if (!isEnvBrowser()) {
  document.documentElement.classList.add('env-game');
}

// ion-icon のSVG取得基準パス。Stencilは new URL(path, base) で解決するため、
// './' のような相対値ではなくドキュメント基準の絶対URL(= web/build/)へ解決して渡す。
setAssetPath(new URL(import.meta.env.BASE_URL, document.baseURI).href);

// ion-icon をカスタム要素として「即時」登録する。
// 旧来の ionicons/loader:defineCustomElements は実行時に import(`./${name}.entry.js`) という
// 動的importでコンポーネントを遅延取得するが、Viteはこのテンプレートリテラルの動的importを
// バンドルできず、FiveM NUI上で ion-icon.entry.js が404になり全アイコンが未定義になる。
// components版は動的importを持たずビルドに内包されるため、この問題を回避できる。
defineIonIcon();

// ブラウザの ?app= / ?guide= でロックを外して指定画面を開く（撮影用）。ゲーム内では無視。
applyBrowserPreview();

const app = mount(App, { target: document.getElementById("app") as HTMLElement  });

export default app
