import { tick } from "svelte";

/**
 * チャット履歴を最新（最下部）から見せる。
 * `tick` だけでは Konsta Messages のレイアウトが未確定のまま
 * scrollHeight≈0 になることがあるため、二重 rAF 後にスクロールする（PHONE-05）。
 */
export async function scrollChatToBottom(
  el: HTMLElement | null | undefined,
  options: { smooth?: boolean } = {},
): Promise<void> {
  const smooth = options.smooth ?? false;
  await tick();
  if (!el) return;

  const apply = () => {
    el.scrollTo({
      top: el.scrollHeight,
      behavior: smooth ? "smooth" : "auto",
    });
  };

  await new Promise<void>((resolve) => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        apply();
        resolve();
      });
    });
  });

  // 画像などで後から高さが伸びる場合に備え、instant 時は直後にもう一度
  if (!smooth) {
    requestAnimationFrame(apply);
  }
}
