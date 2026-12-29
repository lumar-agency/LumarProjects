import type { OfflineOrderEnvelope } from '@lumarcoffe/shared';

const DB_NAME = 'lumarcoffe_offline_db';
const DB_VERSION = 1;
const STORE_ORDERS = 'pending_orders';

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_ORDERS)) {
        db.createObjectStore(STORE_ORDERS, { keyPath: 'clientOrderUuid' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflineOrder(order: OfflineOrderEnvelope): Promise<void> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, 'readwrite');
    tx.objectStore(STORE_ORDERS).put(order);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function listPendingOfflineOrders(): Promise<OfflineOrderEnvelope[]> {
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, 'readonly');
    const req = tx.objectStore(STORE_ORDERS).getAll();
    req.onsuccess = () => resolve((req.result as OfflineOrderEnvelope[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

export async function removeSyncedOfflineOrders(uuids: string[]): Promise<void> {
  if (uuids.length === 0) return;
  const db = await openOfflineDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_ORDERS, 'readwrite');
    const store = tx.objectStore(STORE_ORDERS);
    for (const id of uuids) {
      store.delete(id);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
