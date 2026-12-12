import { writable } from "svelte/store";

// カメラアプリの撮影中かどうか（永続化しない一時的なUI状態）。
// true の間は PhoneFrame 内の通常アプリ表示の代わりに CameraOverlay を表示する。
export const cameraActive = writable(false);

// true の間、撮影完了(cameraDone)してもCameraOverlayは写真アプリへ自動遷移しない。
// ComposeTweet等「撮影した写真をその場で添付したい」呼び出し元が、startCameraを
// 呼ぶ直前にtrueをセットする。CameraOverlay側がcameraDone受信時に一度だけ消費してfalseに戻す。
export const cameraAttachMode = writable(false);

// カメラの「横向き全画面」モードのトグル状態（永続化しない）。
// CameraOverlay内のモードバーから切り替え、PhoneFrame側がこの値を見てフレームの
// サイズ・向き・アニメーションを変更する。カメラ終了時にfalseへリセットされる。
export const cameraLandscape = writable(false);

// 電話が閉じている状態からのクイック録画ショートカット(マウスボタン等)用。
// trueの間、CameraOverlayがマウント完了直後に動画モードへ切り替えて
// 録画を自動開始し、消費したら一度きりfalseへ戻す。
export const cameraQuickRecordPending = writable(false);

// 動画録画中かどうか。CameraOverlay内の録画中インジケーター・プレビューの
// 明度演出・シャッターボタンの見た目切り替えに使う。
export const cameraRecording = writable(false);
