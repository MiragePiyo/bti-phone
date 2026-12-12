<script lang="ts">
  import { useNuiEvent } from "../../utils/useNuiEvent";
  import { fetchNui } from "../../utils/fetchNui";
  import InteractiveNotificationBanner from "./InteractiveNotificationBanner.svelte";

  interface IncomingLawyerBail {
    prisonerSrc: number;
    prisonerName: string;
    jailMinutes: number;
    fullBail: number;
  }

  let incoming = $state<IncomingLawyerBail | null>(null);
  let processing = $state(false);

  useNuiEvent<IncomingLawyerBail>("lawyerBailReceive", (data) => {
    incoming = data;
    processing = false;
  });

  function decline() {
    if (!incoming || processing) return;
    processing = true;
    fetchNui("respondLawyerBail", {
      prisonerSrc: incoming.prisonerSrc,
      accept: false,
    })
      .catch((e) => console.error(e))
      .finally(() => {
        processing = false;
        incoming = null;
      });
  }

  function accept() {
    if (!incoming || processing) return;
    processing = true;
    fetchNui("respondLawyerBail", {
      prisonerSrc: incoming.prisonerSrc,
      accept: true,
    })
      .catch((e) => console.error(e))
      .finally(() => {
        processing = false;
        incoming = null;
      });
  }
</script>

{#if incoming}
  <InteractiveNotificationBanner
    opened={true}
    appName="保釈依頼"
    icon="briefcase-outline"
    iconColor="text-indigo-500"
    message={`${incoming.prisonerName}から保釈の依頼（収監 ${incoming.jailMinutes}分 / 定価 $${incoming.fullBail.toLocaleString()}）`}
    acceptLabel="受け付ける"
    declineLabel="辞退する"
    busy={processing}
    onAccept={accept}
    onDecline={decline}
  />
{/if}
