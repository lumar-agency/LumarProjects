import type { ActiveSession, OfflineOrderEnvelope } from '@lumarcoffe/shared';
import { useCallback, useEffect, useState } from 'react';
import { getSavedSession } from '../services/apiClient';
import {
  enqueueOfflineOrder,
  listPendingOfflineOrders,
} from '../services/offlineQueue';
import {
  flushOfflineOrdersIfReady,
  probeCafeLan,
  type LanHealthResponse,
} from '../services/syncEngine';

export function useOfflineSync(activeSession: ActiveSession | null) {
  const [lanInfo, setLanInfo] = useState<LanHealthResponse | null>(null);
  const [pendingOrders, setPendingOrders] = useState<OfflineOrderEnvelope[]>([]);
  const [lastSyncNotice, setLastSyncNotice] = useState<string | null>(null);

  const refreshQueue = useCallback(async () => {
    const items = await listPendingOfflineOrders();
    setPendingOrders(items);
  }, []);

  const checkAndSync = useCallback(async () => {
    const status = await probeCafeLan();
    setLanInfo(status);
    await refreshQueue();

    if (status?.onCafeLan && (activeSession || getSavedSession())) {
      const syncOutcome = await flushOfflineOrdersIfReady();
      if (syncOutcome && syncOutcome.syncedCount > 0) {
        setLastSyncNotice(
          `✅ Sincronização Automática: ${syncOutcome.syncedCount} pedido(s) anotado(s) fora da rede foram enviados para o café após início de sessão!`
        );
        await refreshQueue();
      }
    }
  }, [activeSession, refreshQueue]);

  useEffect(() => {
    void checkAndSync();

    const onChange = () => void checkAndSync();
    window.addEventListener('online', onChange);
    window.addEventListener('lumarcoffe:lan-toggled', onChange);
    window.addEventListener('lumarcoffe:session-changed', onChange);
    const interval = window.setInterval(() => void checkAndSync(), 5000);

    return () => {
      window.removeEventListener('online', onChange);
      window.removeEventListener('lumarcoffe:lan-toggled', onChange);
      window.removeEventListener('lumarcoffe:session-changed', onChange);
      window.clearInterval(interval);
    };
  }, [checkAndSync]);

  const queueOrderOffline = useCallback(
    async (order: OfflineOrderEnvelope) => {
      await enqueueOfflineOrder(order);
      await refreshQueue();
    },
    [refreshQueue]
  );

  return {
    onCafeLan: Boolean(lanInfo?.onCafeLan),
    lanUrls: lanInfo?.lanUrls ?? [],
    cafeInfo: lanInfo?.cafe ?? null,
    pendingCount: pendingOrders.length,
    pendingOrders,
    lastSyncNotice,
    clearSyncNotice: () => setLastSyncNotice(null),
    queueOrderOffline,
    triggerManualSync: checkAndSync,
  };
}
