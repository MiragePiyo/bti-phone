<script lang="ts">
  import { useNuiEvent } from "../utils/useNuiEvent";
  import { fetchNui } from "../utils/fetchNui";
  import { onMount, type Snippet } from "svelte";
  import { visibility } from "../store/stores.svelte";
  import { isEnvBrowser } from "../utils/misc";
  import { settingsState } from "../store/settings";
  import { phoneState } from "../store/phone";
  import { contactsState } from "../store/contacts";
  import { notificationsState } from "../store/notifications";

  let { children }: { children: Snippet } = $props();

  console.log(
    "VisibilityProvider script initialized. isEnvBrowser:",
    isEnvBrowser(),
  );

  let prevVisible = false;
  $effect(() => {
    const currentVisible = $visibility;
    if (prevVisible && !currentVisible) {
      saveData();
    }
    if (!prevVisible && currentVisible) {
      loadData();
    }
    prevVisible = currentVisible;
  });

  async function saveData() {
    let settingsVal: any;
    let phoneVal: any;
    settingsState.subscribe((s) => (settingsVal = s))();
    phoneState.subscribe((p) => (phoneVal = p))();

    fetchNui("savePhoneData", {
      settings: settingsVal,
      phone: {
        theme: phoneVal.theme,
        volume: phoneVal.volume,
        locale: phoneVal.locale,
        wallpaperUrl: phoneVal.wallpaperUrl,
        barOverride: phoneVal.barOverride,
        scale: phoneVal.scale,
        ownName: phoneVal.ownName,
        avatar: phoneVal.avatar,
      },
    }).catch((err) => console.warn("Failed to save phone data", err));
  }

  async function loadData() {
    try {
      // getNotifications は getPhoneData の結果を使わないので並べて取る。
      // ストアは消さず前回値のまま描画し、応答が来たら差し替える。
      const [data, notifications] = await Promise.all([
        fetchNui("getPhoneData"),
        fetchNui("getNotifications"),
      ]);
      if (data) {
        // ブラウザ環境ではphoneState/settingsStateは既にLocalStorageで永続化されているため、
        // ブラウザ用モックの固定値(getPhoneData)で上書きしない
        if (!isEnvBrowser()) {
          if (data.settings) settingsState.set(data.settings);
          if (data.phone) {
            const rawScale = data.phone.scale;
            phoneState.update((s) => ({
              ...s,
              theme: data.phone.theme ?? s.theme,
              volume: data.phone.volume ?? s.volume,
              locale: data.phone.locale ?? s.locale,
              wallpaperUrl: data.phone.wallpaperUrl ?? s.wallpaperUrl,
              barOverride: data.phone.barOverride ?? s.barOverride,
              // scaleは0.5〜2.5(50%〜250%)の倍率として保持する。旧バージョンの
              // パーセンテージ表記の名残(例: 100)など範囲外の値はデフォルト(1.0)に正規化する
              scale:
                typeof rawScale === "number" && rawScale >= 0.5 && rawScale <= 2.5
                  ? rawScale
                  : 1.0,
              ownNumber: data.phone.ownNumber ?? s.ownNumber,
              ownName: data.phone.ownName ?? s.ownName,
              avatar: data.phone.avatar ?? s.avatar,
            }));
          }
        }
        // Lua空テーブル{}はJSON化すると[]と区別できないオブジェクト{}になるため、
        // 連絡先が0件のときはArray.isArrayで確実に配列化する(下のnotificationsと同じ対策)
        if (Array.isArray(data.contacts)) {
          contactsState.set(data.contacts);
        }
      }

      // 通知一覧（未読＋直近の既読）をロード。
      // markAllNotificationsRead等のサーバー反映がfire-and-forgetのため、
      // 「既読化直後にすぐ閉じて再度開く」とDB更新がこの取得より遅れて
      // 古い(未読の)スナップショットで上書きしてしまうことがある。
      // ローカルで既に既読化済みのIDはサーバー応答より優先して既読を維持する。
      if (Array.isArray(notifications)) {
        const localReadIds = new Set<number>();
        notificationsState.subscribe((list) => {
          for (const n of list) if (n.isRead) localReadIds.add(n.id);
        })();
        notificationsState.set(
          notifications.map((n: any) =>
            localReadIds.has(n.id) ? { ...n, isRead: true } : n,
          ),
        );
      }
    } catch (err) {
      console.warn("Failed to load phone data", err);
    }
  }

  // データのロード/セーブは下の $effect が $visibility の変化を検知して一元的に行う。
  // ここで loadData() も呼ぶと、開くたびに getNotifications 等が二重に発火し、
  // 後から解決した方が既読化直後の状態を古いスナップショットで上書きしてしまう
  // （タップして消したはずの通知がロック画面に一瞬遅れて復活する不具合の原因だった）。
  useNuiEvent<boolean>("setVisible", (visible) => {
    visibility.set(visible);
    if (visible) {
      // スマホを開くたびにロック画面から開始する
      phoneState.update((s) => ({ ...s, locked: true, activeApp: null }));
    }
  });

  // スマホを一度も開いていなくてもスケール等を通知peekに効かせるため、
  // プレイヤーロード時にクライアントから設定を先行プッシュする（PHONE-04）
  useNuiEvent<Record<string, unknown>>("phone:applySettings", (phone) => {
    if (!phone || isEnvBrowser()) return;
    const rawScale = phone.scale;
    phoneState.update((s) => ({
      ...s,
      theme:
        phone.theme === "light" || phone.theme === "dark"
          ? phone.theme
          : s.theme,
      volume: typeof phone.volume === "number" ? phone.volume : s.volume,
      locale: phone.locale === "en" || phone.locale === "ja" ? phone.locale : s.locale,
      wallpaperUrl:
        typeof phone.wallpaperUrl === "string" ? phone.wallpaperUrl : s.wallpaperUrl,
      barOverride:
        phone.barOverride === "auto" ||
        phone.barOverride === "light" ||
        phone.barOverride === "dark"
          ? phone.barOverride
          : s.barOverride,
      scale:
        typeof rawScale === "number" && rawScale >= 0.5 && rawScale <= 2.5
          ? rawScale
          : s.scale,
      ownNumber: typeof phone.ownNumber === "string" ? phone.ownNumber : s.ownNumber,
      ownName: typeof phone.ownName === "string" ? phone.ownName : s.ownName,
      avatar: typeof phone.avatar === "string" ? phone.avatar : s.avatar,
    }));
  });

  onMount(() => {
    console.log(
      "VisibilityProvider onMount triggered. Setting visibility to true if in browser.",
    );
    if (isEnvBrowser()) {
      // ?peek=1 は通知の覗き窓を撮るためのブラウザ専用。全画面にしない。
      const peekPreview =
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).has("peek");
      if (!peekPreview) {
        console.log("VisibilityProvider onMount: Setting visibility to true");
        visibility.set(true);
      }
    } else {
      // リソース再起動直後など、プレイヤーロードイベントを逃した場合の保険
      loadData();
    }

    const keyHandler = (e: KeyboardEvent) => {
      if ($visibility && ["Escape"].includes(e.code)) {
        // saveData() は下の $effect が visibility.set(false) を検知して呼び出す
        fetchNui("hideUI");
        visibility.set(false);
      }
    };

    window.addEventListener("keydown", keyHandler);

    // テキスト入力欄（input/textarea/contenteditable。Konsta ListInput等が内部で
    // 生成する要素も含む）へのフォーカス状態をクライアント(Lua)側へ通知する。
    // これが無いと SetNuiFocusKeepInput が常に true のままとなり、スマホ操作中でも
    // RegisterKeyMapping ベースのゲーム内キーバインド（[I]でps-hud設定、[T]でチャット等）
    // が入力中のキー入力を横取りしてしまう。
    function isTextInputElement(el: EventTarget | null): boolean {
      if (!(el instanceof HTMLElement)) return false;
      const tag = el.tagName;
      return tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable;
    }

    const focusInHandler = (e: FocusEvent) => {
      if (isTextInputElement(e.target)) {
        fetchNui("setInputFocus", { focus: true }).catch(() => {});
      }
    };

    const focusOutHandler = (e: FocusEvent) => {
      if (isTextInputElement(e.target) && !isTextInputElement(e.relatedTarget)) {
        fetchNui("setInputFocus", { focus: false }).catch(() => {});
      }
    };

    window.addEventListener("focusin", focusInHandler);
    window.addEventListener("focusout", focusOutHandler);

    return () => {
      window.removeEventListener("keydown", keyHandler);
      window.removeEventListener("focusin", focusInHandler);
      window.removeEventListener("focusout", focusOutHandler);
    };
  });
</script>

<main>
  {#if $visibility}
    {@render children()}
  {/if}
</main>
