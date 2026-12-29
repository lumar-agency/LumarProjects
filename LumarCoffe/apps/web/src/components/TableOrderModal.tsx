import type {
  ActiveSession,
  FloorTable,
  OfflineOrderEnvelope,
  OrderLineInput,
  OrderRecord,
  StockItem,
} from '@lumarcoffe/shared';
import { useEffect, useState } from 'react';
import { lanFetch } from '../services/apiClient';

export function TableOrderModal({
  table,
  session,
  onCafeLan,
  cafeId,
  queueOrderOffline,
  onClose,
  onOrderSubmitted,
}: {
  table: FloorTable;
  session: ActiveSession | null;
  onCafeLan: boolean;
  cafeId: string;
  queueOrderOffline: (order: OfflineOrderEnvelope) => Promise<void>;
  onClose: () => void;
  onOrderSubmitted: (msg: string) => void;
}) {
  const [stock, setStock] = useState<StockItem[]>([]);
  const [activeOrders, setActiveOrders] = useState<OrderRecord[]>([]);
  const [category, setCategory] = useState<string>('TODAS');
  const [search, setSearch] = useState<string>('');
  const [cart, setCart] = useState<OrderLineInput[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    lanFetch<{ items: StockItem[] }>('/api/stock')
      .then((res) => setStock(res.items))
      .catch(() => {
        const cached = localStorage.getItem('lumarcoffe_cached_menu');
        if (cached) setStock(JSON.parse(cached) as StockItem[]);
      });

    lanFetch<{ orders: OrderRecord[] }>('/api/orders')
      .then((res) => {
        setActiveOrders(
          res.orders.filter(
            (o) =>
              o.tableId === table.id &&
              o.status !== 'DELIVERED' &&
              o.status !== 'CANCELLED'
          )
        );
      })
      .catch(() => {});
  }, [table.id]);

  const changeQty = (item: StockItem, delta: number) => {
    setCart((prev) => {
      const found = prev.find((l) => l.stockItemId === item.id);
      if (!found && delta > 0) {
        return [
          ...prev,
          {
            stockItemId: item.id,
            nameSnapshot: item.name,
            unitPriceCents: item.priceCents,
            quantity: 1,
          },
        ];
      }
      return prev
        .map((l) => (l.stockItemId === item.id ? { ...l, quantity: l.quantity + delta } : l))
        .filter((l) => l.quantity > 0);
    });
  };

  const handleSubmit = async () => {
    if (cart.length === 0) return;
    setSubmitting(true);
    setErr(null);

    const envelope: OfflineOrderEnvelope = {
      clientOrderUuid: crypto.randomUUID(),
      cafeId,
      tableId: table.id,
      tableLabel: table.label,
      customerName:
        session?.actorType === 'STAFF' && session.staffName
          ? `Staff: ${session.staffName}`
          : undefined,
      items: cart,
      notes: notes.trim() || undefined,
      recordedOfflineAt: new Date().toISOString(),
    };

    try {
      if (onCafeLan && session) {
        await lanFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(envelope),
        });
        onOrderSubmitted(
          `✅ Pedido lançado na ${table.label}! Já apareceu em tempo real em todos os ecrãs Admin na rede.`
        );
        onClose();
        return;
      }

      if (onCafeLan && !session) {
        setErr('Selecione um dos PINs rápidos no topo para enviar o pedido como Staff.');
        setSubmitting(false);
        return;
      }

      // Fora da rede LAN: guarda na fila offline e envia assim que reconectar + iniciar sessão
      await queueOrderOffline(envelope);
      onOrderSubmitted(
        `📥 Sem Wi-Fi do café: pedido da ${table.label} guardado localmente e seguirá automaticamente ao entrar na rede!`
      );
      onClose();
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'Erro ao registar pedido na mesa.');
    } finally {
      setSubmitting(false);
    }
  };

  const categories = ['TODAS', ...Array.from(new Set(stock.map((s) => s.category)))];
  const filteredStock = stock.filter((item) => {
    const matchCat = category === 'TODAS' || item.category === category;
    const q = search.trim().toLowerCase();
    const matchSearch = !q || item.name.toLowerCase().includes(q) || item.sku.toLowerCase().includes(q);
    return matchCat && matchSearch;
  });

  const totalCents = cart.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div>
            <span className="modal-eyebrow">ATENDIMENTO DE MESA · STAFF POS</span>
            <h3>🍽️ {table.label} — Adicionar Artigos</h3>
          </div>
          <button type="button" className="btn-close" onClick={onClose}>
            ✕ Fechar
          </button>
        </div>

        {activeOrders.length > 0 && (
          <div className="active-table-orders">
            <strong>Pedidos já em curso nesta mesa ({activeOrders.length}):</strong>
            <div className="active-orders-chips">
              {activeOrders.map((o) => (
                <span key={o.id} className="active-order-chip">
                  {o.items.map((i) => `${i.quantity}x ${i.nameSnapshot}`).join(', ')} —{' '}
                  <b>{(o.totalCents / 100).toFixed(2)} €</b> ({o.status})
                </span>
              ))}
            </div>
          </div>
        )}

        {err && <div className="alert-error">{err}</div>}

        <div className="modal-body-grid">
          <div className="modal-catalog">
            <div className="inline-form" style={{ marginBottom: '0.5rem' }}>
              <input
                className="full-width"
                placeholder="Pesquisar artigo rápido..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>

            <div className="tabs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  className={category === cat ? 'tab active' : 'tab'}
                  onClick={() => setCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="pos-items-grid">
              {filteredStock.map((item) => {
                const line = cart.find((c) => c.stockItemId === item.id);
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`pos-item-btn ${line ? 'in-cart' : ''}`}
                    onClick={() => changeQty(item, +1)}
                  >
                    <div className="pos-item-top">
                      <strong>{item.name}</strong>
                      {line && <span className="pos-qty-badge">{line.quantity}x</span>}
                    </div>
                    <div className="pos-item-bottom">
                      <span>{(item.priceCents / 100).toFixed(2)} €</span>
                      <small>{item.stockQty} {item.unit}</small>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="modal-cart">
            <h4>Artigos Selecionados</h4>
            {cart.length === 0 ? (
              <div className="empty-cart">
                Toque nos artigos à esquerda para adicionar ao pedido da <b>{table.label}</b>.
              </div>
            ) : (
              <ul className="order-lines">
                {cart.map((line) => {
                  const stockRef = stock.find((s) => s.id === line.stockItemId);
                  return (
                    <li key={line.stockItemId}>
                      <div>
                        <b>{line.quantity}x</b> {line.nameSnapshot}
                      </div>
                      <div className="inline-form" style={{ marginBottom: 0 }}>
                        <span>{((line.unitPriceCents * line.quantity) / 100).toFixed(2)} €</span>
                        {stockRef && (
                          <div className="qty-btns">
                            <button type="button" onClick={() => changeQty(stockRef, -1)}>−</button>
                            <button type="button" onClick={() => changeQty(stockRef, +1)}>+</button>
                          </div>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <textarea
              className="full-input"
              rows={2}
              placeholder="Notas para o balcão/cozinha (ex: sem açúcar, chávena escaldada)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />

            <div className="cart-total-box">
              <span>Total deste Pedido</span>
              <strong>{(totalCents / 100).toFixed(2)} €</strong>
            </div>

            <button
              type="button"
              className="btn-primary full-width btn-lg"
              disabled={cart.length === 0 || submitting}
              onClick={() => void handleSubmit()}
            >
              {submitting
                ? 'A enviar...'
                : `✅ Confirmar Pedido na ${table.label} → Admin`}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
