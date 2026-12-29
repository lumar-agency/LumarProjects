import {
  isStructuralElement,
  type ActiveSession,
  type CafeLayoutPayload,
  type FloorTable,
  type OfflineOrderEnvelope,
  type OrderLineInput,
  type StockItem,
} from '@lumarcoffe/shared';
import { useEffect, useState } from 'react';
import { QuickPinBar } from '../components/QuickPinBar';
import { lanFetch, saveActiveSession } from '../services/apiClient';
import { subscribeRealtimeEvents } from '../services/realtimeBus';
import type { LanHealthResponse } from '../services/syncEngine';

const MENU_CACHE_KEY = 'lumarcoffe_cached_menu';
const TABLES_CACHE_KEY = 'lumarcoffe_cached_tables';
const CAFE_ID_CACHE_KEY = 'lumarcoffe_cached_cafe_id';

export function CafePublicPage({
  session,
  onSessionChange,
  onCafeLan,
  cafeInfo,
  pendingCount,
  lastSyncNotice,
  queueOrderOffline,
  preselectedTableId,
  onJumpToAdmin,
}: {
  session: ActiveSession | null;
  onSessionChange: (s: ActiveSession | null) => void;
  onCafeLan: boolean;
  cafeInfo: LanHealthResponse['cafe'] | null;
  pendingCount: number;
  lastSyncNotice: string | null;
  queueOrderOffline: (order: OfflineOrderEnvelope) => Promise<void>;
  preselectedTableId?: string;
  onJumpToAdmin?: () => void;
}) {
  const [tables, setTables] = useState<FloorTable[]>(() => {
    const raw = localStorage.getItem(TABLES_CACHE_KEY);
    return raw ? (JSON.parse(raw) as FloorTable[]) : [];
  });
  const [menu, setMenu] = useState<StockItem[]>(() => {
    const raw = localStorage.getItem(MENU_CACHE_KEY);
    return raw ? (JSON.parse(raw) as StockItem[]) : [];
  });
  const [selectedTableId, setSelectedTableId] = useState<string>(preselectedTableId || '');
  const [activeCategory, setActiveCategory] = useState<string>('TODAS');
  const [customerName, setCustomerName] = useState<string>('');
  const [cart, setCart] = useState<OrderLineInput[]>([]);
  const [notes, setNotes] = useState<string>('');
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (preselectedTableId) {
      setSelectedTableId(preselectedTableId);
    }
  }, [preselectedTableId]);

  useEffect(() => {
    if (cafeInfo?.id) {
      localStorage.setItem(CAFE_ID_CACHE_KEY, cafeInfo.id);
    }

    const refreshPublicData = () => {
      lanFetch<CafeLayoutPayload>('/api/layout')
        .then((data) => {
          const customerTables = data.tables.filter((t) => !isStructuralElement(t.shape));
          setTables(customerTables);
          localStorage.setItem(TABLES_CACHE_KEY, JSON.stringify(customerTables));
          if (!selectedTableId && customerTables[0]) {
            setSelectedTableId(preselectedTableId || customerTables[0].id);
          }
        })
        .catch(() => {
          if (!selectedTableId && tables[0]) {
            setSelectedTableId(tables[0].id);
          }
        });

      lanFetch<{ items: StockItem[] }>('/api/stock')
        .then((data) => {
          const visible = data.items.filter((i) => i.isVisibleOnPage);
          setMenu(visible);
          localStorage.setItem(MENU_CACHE_KEY, JSON.stringify(visible));
        })
        .catch(() => {});
    };

    refreshPublicData();
    return subscribeRealtimeEvents((ev) => {
      if (ev === 'layout:updated' || ev === 'stock:updated') refreshPublicData();
    });
  }, [cafeInfo?.id, onCafeLan]);

  const startTableSession = async () => {
    if (!selectedTableId) return;
    setFeedback(null);
    try {
      const nextSession = await lanFetch<ActiveSession>('/api/auth/customer-session', {
        method: 'POST',
        body: JSON.stringify({ tableId: selectedTableId }),
      });
      saveActiveSession(nextSession);
      onSessionChange(nextSession);
      setFeedback(
        '✅ Sessão iniciada no estabelecimento! Qualquer pedido anotado fora da rede é enviado automaticamente agora.'
      );
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : 'Dispositivo fora da rede do café. Pode continuar a anotar pedidos offline!'
      );
    }
  };

  const updateCartQty = (item: StockItem, delta: number) => {
    setCart((prev) => {
      const found = prev.find((c) => c.stockItemId === item.id);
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
        .map((c) =>
          c.stockItemId === item.id ? { ...c, quantity: c.quantity + delta } : c
        )
        .filter((c) => c.quantity > 0);
    });
  };

  const submitOrQueueOrder = async () => {
    if (cart.length === 0 || !selectedTableId) return;
    const tableObj = tables.find((t) => t.id === selectedTableId);
    const cafeId =
      cafeInfo?.id || localStorage.getItem(CAFE_ID_CACHE_KEY) || 'lumar-cafe-01';

    const envelope: OfflineOrderEnvelope = {
      clientOrderUuid: crypto.randomUUID(),
      cafeId,
      tableId: selectedTableId,
      tableLabel: tableObj?.label ?? 'Mesa',
      customerName: customerName.trim() || undefined,
      items: cart,
      notes: notes.trim() || undefined,
      recordedOfflineAt: new Date().toISOString(),
    };

    if (onCafeLan && session) {
      try {
        await lanFetch('/api/orders', {
          method: 'POST',
          body: JSON.stringify(envelope),
        });
        setCart([]);
        setNotes('');
        setFeedback('☕ Pedido recebido diretamente no balcão do café pela rede local!');
        return;
      } catch {
        // Fallback automático para fila offline
      }
    }

    await queueOrderOffline(envelope);
    setCart([]);
    setNotes('');
    setFeedback(
      '📥 Pedido guardado localmente no dispositivo! Assim que entrar na rede do café e iniciar sessão, será enviado automaticamente para o estabelecimento.'
    );
  };

  const categories = ['TODAS', ...Array.from(new Set(menu.map((m) => m.category)))];
  const visibleMenu =
    activeCategory === 'TODAS'
      ? menu
      : menu.filter((m) => m.category === activeCategory);

  const totalCents = cart.reduce((acc, l) => acc + l.unitPriceCents * l.quantity, 0);

  return (
    <div className="container">
      <header className="topbar">
        <div>
          <h1>☕ {cafeInfo?.name ?? 'LumarCoffe — Página do Café'}</h1>
          <p className="muted">
            {cafeInfo?.welcomeMessage ??
              'Escolha os seus produtos. Se estiver fora da rede do café, o pedido fica anotado e segue automaticamente ao iniciar sessão no local.'}
          </p>
          <div className="status-row">
            <span className={onCafeLan ? 'status-dot online' : 'status-dot offline'}>
              {onCafeLan
                ? '📡 Ligado ao Wi-Fi Local do Café'
                : '📴 Fora da Rede — Modo Anotação Offline'}
            </span>
            {pendingCount > 0 && (
              <span className="pending-badge">
                ⏳ {pendingCount} pedido(s) prontos para envio automático ao iniciar sessão
              </span>
            )}
          </div>
        </div>

        <div className="inline-form" style={{ marginBottom: 0 }}>
          <select
            value={selectedTableId}
            onChange={(e) => setSelectedTableId(e.target.value)}
          >
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                {t.label} ({t.seats} lugares)
              </option>
            ))}
          </select>

          <button className="btn-primary" onClick={() => void startTableSession()}>
            {session ? '✓ Sessão Ativa no Café' : 'Iniciar Sessão na Mesa'}
          </button>
        </div>
      </header>

      {lastSyncNotice && <div className="alert-success">{lastSyncNotice}</div>}
      {feedback && <div className="alert-info">{feedback}</div>}

      <div className="cafe-page-grid">
        <section className="card">
          <div className="card-header">
            <h2>Carta & Especialidades</h2>
            <div className="tabs">
              {categories.map((cat) => (
                <button
                  key={cat}
                  className={activeCategory === cat ? 'tab active' : 'tab'}
                  onClick={() => setActiveCategory(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="menu-grid">
            {visibleMenu.map((item) => {
              const inCart = cart.find((c) => c.stockItemId === item.id);
              return (
                <div key={item.id} className="menu-item">
                  <div>
                    <strong>{item.name}</strong>
                    <span className="muted-block">
                      {item.category} · {item.stockQty > 0 ? 'Disponível' : 'Últimas unidades'}
                    </span>
                  </div>
                  <div className="menu-item-right">
                    <b className="price-inline">{(item.priceCents / 100).toFixed(2)} €</b>
                    {inCart ? (
                      <div className="qty-btns">
                        <button type="button" onClick={() => updateCartQty(item, -1)}>
                          −
                        </button>
                        <span className="qty-num">{inCart.quantity}</span>
                        <button type="button" onClick={() => updateCartQty(item, +1)}>
                          +
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        className="btn-secondary btn-sm"
                        onClick={() => updateCartQty(item, +1)}
                      >
                        + Adicionar
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <aside className="card sticky-cart">
          <h2>🧾 O Seu Pedido</h2>
          <input
            className="full-input"
            placeholder="O seu nome (opcional)"
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
          />

          {cart.length === 0 ? (
            <div className="empty-cart">
              Toque em <b>+ Adicionar</b> nos artigos da carta para preparar o pedido da sua mesa.
            </div>
          ) : (
            <ul className="order-lines">
              {cart.map((line) => (
                <li key={line.stockItemId}>
                  <span>
                    <b>{line.quantity}x</b> {line.nameSnapshot}
                  </span>
                  <span>{((line.unitPriceCents * line.quantity) / 100).toFixed(2)} €</span>
                </li>
              ))}
            </ul>
          )}

          <textarea
            className="full-input"
            rows={2}
            placeholder="Observações (ex: café curto, água natural, sem açúcar)"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="cart-total-box">
            <span>Total a Pagar no Café</span>
            <strong>{(totalCents / 100).toFixed(2)} €</strong>
          </div>

          <button
            className="btn-primary full-width"
            disabled={cart.length === 0}
            onClick={() => void submitOrQueueOrder()}
          >
            {onCafeLan && session
              ? 'Enviar Pedido para o Balcão →'
              : '📥 Anotar Pedido Offline (Auto-Sync ao Iniciar Sessão)'}
          </button>
        </aside>
      </div>

      <div className="card" style={{ marginTop: '1rem' }}>
        <QuickPinBar
          activeSession={session}
          onLoggedIn={(nextSession) => {
            onSessionChange(nextSession);
            onJumpToAdmin?.();
          }}
        />
      </div>
    </div>
  );
}
