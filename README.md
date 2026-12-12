# bti-phone

> A smartphone UI for a Japanese GTA V roleplay server (FiveM), built with **Svelte 5**, **Konsta UI** and **Vite**. This repository contains the UI only; it runs in a normal browser with mock data, so you can try it without the game. **[Open the demo](https://miragepiyo.github.io/bti-phone/)**

FiveM の日本語ロールプレイサーバー向けに作った、スマホの画面（NUI）です。ゲームの中ではサーバー側の Lua とつながって動きますが、このリポジトリには画面だけを置いています。ブラウザで開くと、モックのデータで動きます。

**[デモを開く](https://miragepiyo.github.io/bti-phone/)**

## アプリ

- **ぴよったー:** SNS。プレイヤーと AI の NPC が投稿し、リプライ・いいね・引用・DM ができる
- **メッセージ・通話**
- **カメラ・写真**
- **ヒント:** サーバーの遊び方のガイド。Markdown（`docs/player/*.md`）からビルド時に組み立てる
- **ウォレット・暗号資産・ガレージ・メモ・リマインダー** など

## 動かす

```bash
cd bti-phone/web
pnpm install
pnpm dev        # http://localhost:5173
```

`?app=<アプリ名>` を付けると、ロックを外してそのアプリを開きます。

## 構成

```text
bti-phone/web/              画面（Svelte 5 + Konsta UI + Vite）
  src/utils/fetchNui.mock.ts  ブラウザで開いたときのモックの応答
bti-lib/web-shared/hints/   ヒントの文書の読み込みと解析（他の画面と共有）
docs/player/                ヒントの本文（Markdown）
```

開発は非公開のリポジトリで行っていて、このリポジトリはそこから画面の部分だけを写して更新しています。そのため、Pull Request はここに直接は取り込めません。気づいたことは Issues に書いてください。

## ライセンス

[MIT](LICENSE)。アイコンは [Ionicons](https://ionic.io/ionicons)（MIT）を使っています。
