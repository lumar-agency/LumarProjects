import type { OrderRecord, OrderStatus } from '@lumarcoffe/shared';
import { useCallback, useEffect, useState } from 'react';
import { lanFetch } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';

const NEXT_STATUS: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  NEW: { next: 'PREPARING', label: 'Iniciar Preparação →' },
  PREPARING: { next: 'READY', label: 'Marcar Pronto →' },
  READY: { next: 'DELIVERED', label: 'Marcar Entregue ✓' },
};

export function OrdersBoard() {
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [filter, setFilter] = useState<'ACTIVE' | 'ALL' | 'OFFLINE_SYNC'>('ACTIVE');
  const [liveFlash, setLiveFlash] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const res = await lanFetch<{ orders: OrderRecord[] }>('/api/orders');
      setOrders(res.orders);
      setErr(null);
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Sem ligação à LAN do café');
    }
  }, []);

  useEffect(() => {
    void loadOrders();

    return subscribeRealtimeEvents((ev, payload) => {
      if (ev === 'order:created') {
        const info = payload as { tableLabel?: string } | undefined;
        setLiveFlash(
          `🔔 Novo pedido acabado de entrar ${info?.tableLabel ? `na ${info.tableLabel}` : ''}!`
        );
        void loadOrders();
      } else if (ev === 'order:synced' || ev === 'order:status_changed') {
        void loadOrders();
      }
    });
  }, [loadOrders]);

  const changeStatus = async (id: string, status: OrderStatus) => {
    try {
      await lanFetch(`/api/orders/${id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      await loadOrders();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Toque num PIN de acesso rápido acima para gerir pedidos.');
    }
  };

  const visibleOrders = orders.filter((o) => {
    if (filter === 'ACTIVE') return o.status !== 'DELIVERED' && o.status !== 'CANCELLED';
    if (filter === 'OFFLINE_SYNC') return o.origin === 'OFFLINE_SYNC';
    return true;
  });

  const totalRevenueCents = orders
    .filter((o) => o.status !== 'CANCELLED')
    .reduce((acc, o) => acc + o.totalCents, 0);
  const syncedOfflineCount = orders.filter((o) => o.origin === 'OFFLINE_SYNC').length;

  return (
    <section className="card">
      {liveFlash && (
        <div className="alert-success" onClick={() => setLiveFlash(null)}>
          {liveFlash}
        </div>
      )}

      <div className="kpi-strip">
        <div className="kpi-card">
          <span>Pedidos Ativos no Balcão</span>
          <strong>
            {orders.filter((o) => o.status !== 'DELIVERED' && o.status !== 'CANCELLED').length}
          </strong>
        </div>
        <div className="kpi-card">
          <span>Recebidos de Sync Offline</span>
          <strong>{syncedOfflineCount}</strong>
        </div>
        <div className="kpi-card">
          <span>Volume Registado</span>
          <strong>{(totalRevenueCents / 100).toFixed(2)} €</strong>
        </div>
      </div>

      <div className="card-header">
        <div>
          <h2>🔔 Controlo de Pedidos em Tempo Real (Admin & Balcão)</h2>
          <p className="muted">
            Qualquer pedido feito pelo Staff numa mesa ou por um Cliente na página aparece aqui ao vivo em toda a rede.
          </p>
        </div>
        <div className="tabs">
          <button
            className={filter === 'ACTIVE' ? 'tab active' : 'tab'}
            onClick={() => setFilter('ACTIVE')}
          >
            Em Curso
          </button>
          <button
            className={filter === 'OFFLINE_SYNC' ? 'tab active' : 'tab'}
            onClick={() => setFilter('OFFLINE_SYNC')}
          >
            Sync Offline ({syncedOfflineCount})
          </button>
          <button
            className={filter === 'ALL' ? 'tab active' : 'tab'}
            onClick={() => setFilter('ALL')}
          >
            Todos ({orders.length})
          </button>
        </div>
      </div>

      {err && <div className="alert-error">{err}</div>}

      {visibleOrders.length === 0 ? (
        <div className="empty-state">
          Nenhum pedido pendente neste filtro. Vá a <b>🪑 Disposição & Mesas</b> e toque numa mesa para lançar um pedido!
        </div>
      ) : (
        <div className="orders-grid">
          {visibleOrders.map((order) => {
            const quickNext = NEXT_STATUS[order.status];
            return (
              <div key={order.id} className={`order-card status-border-${order.status.toLowerCase()}`}>
                <div className="order-top">
                  <div>
                    <strong>{order.tableLabel}</strong>
                    {order.customerName && <span className="customer-tag"> · {order.customerName}</span>}
                  </div>
                  <span className={`badge origin-${order.origin.toLowerCase()}`}>
                    {order.origin === 'OFFLINE_SYNC'
                      ? '🔄 Sync Offline'
                      : order.origin === 'CAFE_PAGE'
                      ? '📱 Página Café'
                      : '🍽️ Staff Mesa'}
                  </span>
                </div>

                {order.stockWarning && (
                  <div className="alert-error compact">
                    ⚠️ Alerta Stock: artigo com stock reduzido à chegada do pedido.
                  </div>
                )}

                <ul className="order-lines">
                  {order.items.map((line, idx) => (
                    <li key={idx}>
                      <span>
                        <b>{line.quantity}x</b> {line.nameSnapshot}
                      </span>
                      <span>{((line.unitPriceCents * line.quantity) / 100).toFixed(2)} €</span>
                    </li>
                  ))}
                </ul>

                {order.notes && <p className="order-note">“{order.notes}”</p>}

                <div className="order-footer">
                  <strong>{(order.totalCents / 100).toFixed(2)} €</strong>
                  <div className="inline-form" style={{ marginBottom: 0 }}>
                    {quickNext && (
                      <button
                        type="button"
                        className="btn-primary btn-sm"
                        onClick={() => void changeStatus(order.id, quickNext.next)}
                      >
                        {quickNext.label}
                      </button>
                    )}
                    <select
                      value={order.status}
                      onChange={(e) => void changeStatus(order.id, e.target.value as OrderStatus)}
                    >
                      <option value="NEW">Novo</option>
                      <option value="PREPARING">Preparação</option>
                      <option value="READY">Pronto</option>
                      <option value="DELIVERED">Entregue</option>
                      <option value="CANCELLED">Cancelado</option>
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
