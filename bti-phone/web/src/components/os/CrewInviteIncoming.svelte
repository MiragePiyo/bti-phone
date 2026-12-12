<script lang="ts">
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { fetchNui } from "../../utils/fetchNui";
  import { phoneState } from "../../store/phone";
  import { contactsState } from "../../store/contacts";
  import { markAllRead } from "../../store/notifications";
  import InteractiveNotificationBanner from "./InteractiveNotificationBanner.svelte";

  interface IncomingCrewInvite {
    leaderId: number;
    leaderName: string;
    leaderNumber: string | null;
    label?: string;
  }

  let incoming = $state<IncomingCrewInvite | null>(null);
  let processing = $state(false);

  // 連絡先アプリに登録済みならその名前/写真を優先して表示する
  let leaderContact = $derived(
    incoming?.leaderNumber
      ? ($contactsState.find((c) => c.number === incoming!.leaderNumber) ?? null)
      : null,
  );
  let leaderDisplayName = $derived(leaderContact?.name || incoming?.leaderName || "");

  // bti-lsheistからのクルー招待着信
  useNuiEvent<IncomingCrewInvite>("crewInviteReceive", (data) => {
    incoming = data;
    processing = false;
  });

  function decline() {
    if (!incoming || processing) return;
    processing = true;
    fetchNui("respondCrewInvite", { accept: false })
      .catch((e) => console.error(e))
      .finally(() => {
        processing = false;
        incoming = null;
      });
  }

  async function accept() {
    if (!incoming || processing) return;
    processing = true;
    try {
      await fetchNui("respondCrewInvite", { accept: true });
      // クルー参加後、イベントアプリを開いて状況を確認できるようにする
      markAllRead();
      fetchNui("markAllNotificationsRead").catch(() => {});
      phoneState.update((s) => ({ ...s, locked: false, activeApp: "event" }));
    } catch (e) {
      console.error(e);
    } finally {
      processing = false;
      incoming = null;
    }
  }
</script>

{#if incoming}
  <InteractiveNotificationBanner
    opened={true}
    appName={incoming.label ?? "クルー招待"}
    icon="car-sport-outline"
    iconColor="text-orange-500"
    message={`${leaderDisplayName}から${incoming.label ? incoming.label + "の" : ""}クルーに招待されています`}
    thumbnail={leaderContact?.avatar ?? null}
    acceptLabel="参加する"
    declineLabel="辞退する"
    busy={processing}
    onAccept={accept}
    onDecline={decline}
  />
{/if}
