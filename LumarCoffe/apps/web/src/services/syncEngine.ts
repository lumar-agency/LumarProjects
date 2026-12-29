import type { OfflineSyncResult } from '@lumarcoffe/shared';
import {
  getSavedSession,
  isRunningInSimulatorMode,
  lanFetch,
} from './apiClient';
import { isSimulatedLanConnected } from './lanSimulator';
import {
  listPendingOfflineOrders,
  removeSyncedOfflineOrders,
} from './offlineQueue';

export interface LanHealthResponse {
  ok: boolean;
  onCafeLan: boolean;
  simulated?: boolean;
  lanUrls?: string[];
  cafe: {
    id: string;
    slug: string;
    name: string;
    themeColor: string;
    welcomeMessage: string;
  };
}

let isFlushing = false;

export async function probeCafeLan(): Promise<LanHealthResponse | null> {
  if (isRunningInSimulatorMode()) {
    if (!isSimulatedLanConnected()) return null;
    try {
      return await lanFetch<LanHealthResponse>('/api/health/lan');
    } catch {
      return null;
    }
  }

  try {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 2200);
    const res = await fetch('/api/health/lan', { signal: controller.signal });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const ct = res.headers.get('content-type') || '';
    if (!ct.includes('application/json')) {
      return await lanFetch<LanHealthResponse>('/api/health/lan');
    }
    return (await res.json()) as LanHealthResponse;
  } catch {
    return null;
  }
}

/**
 * Envia automaticamente os pedidos anotados fora da rede ASSIM QUE:
 * 1) O dispositivo está ligado à rede local do café (probeCafeLan OK)
 * 2) Existe uma sessão iniciada e válida para esse estabelecimento (getSavedSession OK)
 */
export async function flushOfflineOrdersIfReady(): Promise<OfflineSyncResult | null> {
  if (isFlushing) return null;

  const session = getSavedSession();
  if (!session) return null;

  const lanStatus = await probeCafeLan();
  if (!lanStatus?.onCafeLan || lanStatus.cafe.id !== session.cafeId) {
    return null;
  }

  const pending = await listPendingOfflineOrders();
  const matchingOrders = pending.filter(
    (o) => !o.cafeId || o.cafeId === lanStatus.cafe.id
  );
  if (matchingOrders.length === 0) return null;

  isFlushing = true;
  try {
    const result = await lanFetch<OfflineSyncResult>('/api/orders/sync', {
      method: 'POST',
      body: JSON.stringify({ orders: matchingOrders }),
    });

    const confirmedUuids = result.results.map((r) => r.clientOrderUuid);
    await removeSyncedOfflineOrders(confirmedUuids);
    return result;
  } finally {
    isFlushing = false;
  }
}
