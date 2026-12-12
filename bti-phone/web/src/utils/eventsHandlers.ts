import { IS_BROWSER, RESOURCE_NAME } from '../store/stores.svelte';
import type { NuiMessage } from '../typings/events';
import { onDestroy, onMount } from 'svelte';

const isBrowser = IS_BROWSER;
const resourceName = RESOURCE_NAME;

const debugEventListeners: Record<string, any> = {};

/**
 * Get the current environment. Whether it's the browser or the client
 */
export const IsEnvBrowser = (): boolean => !(window as any).invokeNative;

/**
 * Send an event to the Client
 * @param eventName The name of the event to send
 * @param data The data to send with the event
 * @returns {Promise<T>} The callback response from the Client
 **/
export async function SendEvent<T = any, P = any>(
    eventName: string,
    data: T = {} as T,
): Promise<P> {
    if (isBrowser == true) {
        const debugReturn = await DebugEventCallback<T>(eventName, data);
        return Promise.resolve(debugReturn as P);
    }
    const options = {
        method: 'post',
        headers: {
            'Content-Type': 'application/json; charset=UTF-8',
        },
        body: JSON.stringify(data),
    };

    const resp: Response = await fetch(
        `https://${resourceName}/${eventName}`,
        options,
    );
    const text = await resp.text();
    if (!text || text.trim() === '') return {} as P;
    try {
        return JSON.parse(text);
    } catch {
        return {} as P;
    }
}

/**
 * Listen for an event from the Client
 * @param action The name of the event to listen for
 * @param handler The callback to run when the event is received
 * @returns {void}
 **/
export function ReceiveEvent<T = unknown>(
    action: string,
    handler: (data: T) => void,
) {
    const eventListener = (event: MessageEvent<NuiMessage<T>>) => {
        const { action: eventAction, data } = event.data;
        eventAction === action && handler(data);
    };

    // Add the event listener on mount and remove it on unmount
    onMount(() => window.addEventListener('message', eventListener));
    onDestroy(() => window.removeEventListener('message', eventListener));
}

/**
 * Emulate an event sent from the Client
 * @param action The name of the event to send
 * @param data The data to send with the event
 * @param timer The time to wait before sending the event (in ms)
 * @returns {void}
 **/
export async function DebugEventSend<P>(action: string, data?: P, timer = 0) {
    if (!isBrowser) return;
    setTimeout(() => {
        const event = new MessageEvent('message', {
            data: { action, data },
        });
        window.dispatchEvent(event);
    }, timer);
}

/**
 * Emulate an NUICallback in the Client
 * @param action The name of the event to listen for
 * @param handler The callback to run when the event is received
 * @returns {void}
 **/
export async function DebugEventReceive<T>(
    action: string,
    handler?: (data: T) => unknown,
) {
    if (!isBrowser) return;

    if (debugEventListeners[action] !== undefined) {
        console.log(
            `%c[DEBUG] %c${action} %cevent already has a debug receiver.`,
            'color: red; font-weight: bold;',
            'color: green',
            '',
        );
        return;
    }

    debugEventListeners[action] = handler;
}

/**
 * @private
 */
export async function DebugEventCallback<T>(action: string, data?: T) {
    if (!isBrowser) return;

    const handler = debugEventListeners[action];
    if (handler === undefined) {
        console.log(`[DEBUG] ${action} event does not have a debugger.`);
        return {};
    }

    const result = await handler(data);
    return result;
}
