/**
 * @param eventName - The endpoint eventname to target
 * @param data - Data you wish to send in the NUI Callback
 *
 * @return returnData - A promise for the data sent back by the NuiCallbacks CB argument
 */

import { isEnvBrowser } from "./misc";

export async function fetchNui<T = any>(
  eventName: string,
  data: unknown = {},
): Promise<T> {
  // 本番ビルドではこのブロックごと落ちる（Vite が import.meta.env.DEV を false に置換する）。
  // ブラウザ確認（nui-preview / nui-shot の vite dev）ではモックを dynamic import する。
  if (import.meta.env.DEV) {
    if (isEnvBrowser()) {
      const { getBrowserMock } = await import("./fetchNui.mock");
      return getBrowserMock(eventName, data) as T;
    }
  }

  const options = {
    method: "post",
    headers: {
      "Content-Type": "application/json; charset=UTF-8",
    },
    body: JSON.stringify(data),
  };

  const resourceName = (window as any).GetParentResourceName
    ? (window as any).GetParentResourceName()
    : "nui-frame-app";

  const resp = await fetch(`https://${resourceName}/${eventName}`, options);

  const text = await resp.text();
  if (!text || text.trim() === "") {
    return {} as any;
  }

  try {
    return JSON.parse(text);
  } catch (err) {
    console.warn(
      `[fetchNui] Failed to parse JSON response for event: ${eventName}`,
      err,
      text,
    );
    return {} as any;
  }
}
