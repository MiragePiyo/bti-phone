<script lang="ts">
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { fetchNui } from "../../utils/fetchNui";
  import { t } from "../../store/i18n";
  import { phoneState } from "../../store/phone";
  import { contactsState, type Contact } from "../../store/contacts";
  import InteractiveNotificationBanner from "./InteractiveNotificationBanner.svelte";

  interface IncomingAirDrop {
    senderId: number;
    senderName: string;
    contact: Contact;
  }

  function upsertContact(contact: Contact) {
    contactsState.update((list) => {
      const idx = list.findIndex((c) => c.id === contact.id);
      const updated =
        idx >= 0
          ? list.map((c, i) => (i === idx ? contact : c))
          : [...list, contact];
      return updated.sort((a, b) =>
        (a.name || "").localeCompare(b.name || "", "ja"),
      );
    });
  }

  let incoming = $state<IncomingAirDrop | null>(null);
  let processing = $state(false);

  // 送信側からのAirDrop着信。処理中・表示中は上書きしない（連打でバナーが多重化する）
  useNuiEvent<IncomingAirDrop>("airdropReceive", (data) => {
    if (incoming || processing) return;
    incoming = data;
    processing = false;
  });

  // 承諾により相手側にも自分の連絡先が追加された際の同期
  useNuiEvent<Contact>("contactAdded", (contact) => {
    upsertContact(contact);
  });

  function decline() {
    incoming = null;
  }

  async function accept() {
    if (!incoming || processing) return;
    processing = true;
    try {
      const myContact: Contact = {
        name: $phoneState.ownName,
        number: $phoneState.ownNumber,
        avatar: $phoneState.avatar,
      };
      const res = await fetchNui("acceptAirDrop", {
        senderId: incoming.senderId,
        contact: incoming.contact,
        myContact,
      });

      if (res.success && res.result) {
        if (!res.result.isSelf) {
          upsertContact(res.result);
        }
      } else {
        alert(res.result || $t("addContactFailed"));
      }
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
    appName="AirDrop"
    icon="radio-outline"
    iconColor="text-blue-500"
    message={`${incoming.senderName}${$t("airdropReceiveMessage")}`}
    thumbnail={incoming.contact.avatar}
    acceptLabel={$t("accept")}
    declineLabel={$t("decline")}
    busy={processing}
    onAccept={accept}
    onDecline={decline}
  />
{/if}
