import { io, type Socket } from 'socket.io-client';
import { isRunningInSimulatorMode } from './apiClient';

let sharedSocket: Socket | null = null;
const localChannel =
  typeof BroadcastChannel !== 'undefined'
    ? new BroadcastChannel('lumarcoffe_local_sync')
    : null;

export type RealtimeEventName =
  | 'order:created'
  | 'order:synced'
  | 'order:status_changed'
  | 'layout:updated'
  | 'stock:updated'
  | 'staff:updated';

export function notifyLocalSimBroadcast(event: RealtimeEventName, payload?: unknown): void {
  localChannel?.postMessage({ event, payload });
  window.dispatchEvent(new CustomEvent(`lumarcoffe:${event}`, { detail: payload }));
  window.dispatchEvent(new CustomEvent('lumarcoffe:sim-updated', { detail: { event, payload } }));
}

if (localChannel) {
  localChannel.onmessage = (msg) => {
    const data = msg.data as { event?: RealtimeEventName; payload?: unknown };
    if (data?.event) {
      window.dispatchEvent(new CustomEvent(`lumarcoffe:${data.event}`, { detail: data.payload }));
      window.dispatchEvent(new CustomEvent('lumarcoffe:sim-updated', { detail: data }));
    }
  };
}

export function subscribeRealtimeEvents(
  handler: (event: RealtimeEventName, payload: unknown) => void
): () => void {
  const events: RealtimeEventName[] = [
    'order:created',
    'order:synced',
    'order:status_changed',
    'layout:updated',
    'stock:updated',
    'staff:updated',
  ];

  const domListeners = events.map((ev) => {
    const fn = (e: Event) => handler(ev, (e as CustomEvent).detail);
    window.addEventListener(`lumarcoffe:${ev}`, fn);
    return { ev, fn };
  });

  if (!isRunningInSimulatorMode()) {
    if (!sharedSocket) {
      sharedSocket = io('/', { transports: ['websocket', 'polling'] });
    }
    for (const ev of events) {
      sharedSocket.on(ev, (payload: unknown) => handler(ev, payload));
    }
  }

  return () => {
    for (const { ev, fn } of domListeners) {
      window.removeEventListener(`lumarcoffe:${ev}`, fn);
    }
  };
}
